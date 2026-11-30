/** Upload hash-addressed private originals, then validate/import via the linked admin workflow.
 * node --env-file=apps/web/.env.local scripts/publish-computing-materials.mjs [--upload] [--apply] [--publish]
 * Default is a database dry run; --publish requires --apply. Never logs credentials.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const web = createRequire(resolve('apps/web/package.json'));
const { S3Client, HeadObjectCommand, PutObjectCommand, GetObjectCommand } = web('@aws-sdk/client-s3');
const directory = resolve('supabase/content/computing-20261130');
const intake = resolve('.content-sync/computing-20261130');
const inventory = JSON.parse(readFileSync(resolve(directory, 'sources.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(resolve(directory, 'manifest.json'), 'utf8'));
const apply = process.argv.includes('--apply');
const publish = process.argv.includes('--publish');
if (publish && !apply) throw Error('--publish requires --apply');

if (process.argv.includes('--upload')) {
  for (const name of ['R2_ACCOUNT_ID','R2_BUCKET','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY']) if (!process.env[name]) throw Error(`Missing ${name}`);
  const client = new S3Client({region:'auto',endpoint:`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY},requestChecksumCalculation:'WHEN_REQUIRED'});
  for (const item of inventory.materials) {
    const bytes = readFileSync(resolve(intake, item.original));
    if (bytes.length !== item.bytes || createHash('sha256').update(bytes).digest('hex') !== item.sha256) throw Error('Local integrity mismatch');
    const Key = `course-materials/${item.sha256}${item.original.endsWith('.pdf') ? '.pdf' : '.pptx'}`;
    const args = {Bucket:process.env.R2_BUCKET,Key};
    let exists = false;
    try {
      const head = await client.send(new HeadObjectCommand(args));
      if (head.ContentLength !== item.bytes || head.Metadata?.sha256 !== item.sha256) throw Error('Existing object conflicts with source');
      exists = true;
    } catch (error) { if (error.$metadata?.httpStatusCode !== 404) throw error; }
    if (!exists) await client.send(new PutObjectCommand({...args,Body:bytes,Metadata:{sha256:item.sha256},
      ContentType:Key.endsWith('.pdf')?'application/pdf':'application/vnd.openxmlformats-officedocument.presentationml.presentation',CacheControl:'private, max-age=31536000, immutable',IfNoneMatch:'*'}));
    const object = await client.send(new GetObjectCommand(args));
    const downloaded = await object.Body.transformToByteArray();
    if (createHash('sha256').update(downloaded).digest('hex') !== item.sha256) throw Error('Remote integrity mismatch');
    console.log(`${exists ? 'Verified' : 'Uploaded and verified'}: ${item.filename}`);
  }
}

const statements = [];
for (const entry of manifest.courses) {
  const bytes = readFileSync(resolve(directory, entry.file));
  if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw Error('Manifest mismatch');
  const bundle = bytes.toString('utf8');
  if (bundle.includes('$computing_bundle$')) throw Error('Unexpected SQL delimiter');
  statements.push(`result := public.admin_sync_course_material_batch_v1('computing-20261130',$computing_bundle$${bundle}$computing_bundle$::jsonb,${!apply},${publish});
    if result->>'valid' is distinct from 'true' then raise exception 'Course validation failed: %',result; end if;
    results := results || jsonb_build_array(jsonb_build_object('course',${"'"+entry.course.replaceAll("'","''")+"'"},'result',result));`);
}
// Same transaction: a failed course leaves no partial database import.
const sql = `begin;
create temporary table computing_import_results(result jsonb);
do $computing_import$
declare actor uuid; result jsonb; results jsonb := '[]';
begin
 select user_id into actor from public.user_roles where role='admin' order by user_id limit 1;
 if actor is null then raise exception 'No administrator configured'; end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 ${statements.join('\n')}
 insert into computing_import_results values(results);
end $computing_import$;
select result from computing_import_results;
commit;`;
const file = resolve(intake, `database-${apply ? publish ? 'publish' : 'drafts' : 'validate'}.sql`);
writeFileSync(file, sql);
if (apply && !process.argv.includes('--upload')) {
  const client = new S3Client({region:'auto',endpoint:`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY}});
  for (const item of inventory.materials) {
    const Key = `course-materials/${item.sha256}${item.original.endsWith('.pdf') ? '.pdf' : '.pptx'}`;
    const head = await client.send(new HeadObjectCommand({Bucket:process.env.R2_BUCKET,Key}));
    if (head.ContentLength !== item.bytes || head.Metadata?.sha256 !== item.sha256) throw Error('Source upload must be verified before publication');
  }
}
// On Windows use the CLI's installed executable, avoiding shell interpolation.
const cli = process.platform === 'win32' ? [process.execPath, resolve(process.env.APPDATA,'npm/node_modules/supabase/dist/supabase.js')] : ['supabase'];
execFileSync(cli[0], [...cli.slice(1),'db','query','--linked','--file',file], {stdio:'inherit'});
