import assert from 'node:assert/strict';
import { PGlite } from '../../.xp-test-runtime/node_modules/@electric-sql/pglite/dist/index.js';
import { pgcrypto } from '../../.xp-test-runtime/node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.js';
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const db = new PGlite({ extensions: { pgcrypto } });
let stage = 'bootstrap';
try {
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create schema realtime; create schema storage;
create table auth.users (is_anonymous boolean default false,instance_id uuid,id uuid primary key,aud text,role text,email text,encrypted_password text,email_confirmed_at timestamptz,last_sign_in_at timestamptz,banned_until timestamptz,deleted_at timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz,updated_at timestamptz,confirmation_token text,recovery_token text,email_change_token_new text,email_change text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated,service_role;
grant execute on function auth.uid() to anon,authenticated,service_role;
create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$ select $$;
`);
for (const name of fs.readdirSync(path.join(root,'supabase/migrations')).sort()) {
  if(name.includes('_jobs.sql')) continue;
  if(name > '20261031000000' && name !== '20261130170000_isolated_course_material_batches.sql') continue;
  if(process.argv.includes('--base-only') && /mastery_xp|welcome_xp_leaderboards/.test(name)) continue;
  stage = name;
  await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',name),'utf8'));

}

stage='fixtures';
await db.exec(fs.readFileSync('supabase/seed.sql','utf8'));
const packs=JSON.parse(fs.readFileSync('supabase/content/computing-20261130/manifest.json','utf8')).courses.map(e=>JSON.parse(fs.readFileSync('supabase/content/computing-20261130/'+e.file,'utf8')));
await db.query("select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000002',false)");
const sync=async(key,bundle,dry=true,publish=false)=>(await db.query('select public.admin_sync_course_material_batch_v1($1,$2::jsonb,$3,$4) result',[key,JSON.stringify(bundle),dry,publish])).rows[0].result;
for(const pack of packs){
 stage=pack.course_code;
 const check=await sync('computing-20261130',pack);
 assert.equal(check.valid,true,JSON.stringify(check));
 const original=(await db.query('select * from private.course_material_sync')).rows;
 const first=await sync('computing-20261130',pack,false,true);
 assert.equal(first.published,true);
 const counts=(await db.query('select (select count(*) from public.lesson_versions) lessons,(select count(*) from public.question_versions) questions,(select count(*) from public.assessment_versions) assessments')).rows;
 assert.equal((await sync('computing-20261130',pack,false,true)).unchanged,true);
 assert.deepEqual((await db.query('select (select count(*) from public.lesson_versions) lessons,(select count(*) from public.question_versions) questions,(select count(*) from public.assessment_versions) assessments')).rows,counts);
 assert.deepEqual((await db.query('select * from private.course_material_sync')).rows,original);
}
// A second independent batch must not modify this batch's journal or assessments.
const before=(await db.query('select * from private.course_material_import_batches order by course_id,batch_key')).rows;
const other=structuredClone(packs[0]);
other.lessons.forEach(l=>l.logical_key+='-other');other.questions.forEach(q=>q.logical_question_key+='-other');
assert.equal((await sync('another-batch',other,false,true)).published,true);
assert.deepEqual((await db.query("select * from private.course_material_import_batches where batch_key='computing-20261130' order by course_id,batch_key")).rows,before);
await db.query("select set_config('request.jwt.claim.sub','90000000-0000-4000-8000-000000000001',false)");
await assert.rejects(sync('computing-20261130',packs[0]),/FORBIDDEN/);
console.log('PASS: 11 course imports validate/publish, repeat without new versions, preserve other batches and reject students.');
await db.close();
} catch(error) {console.error(stage,error);await db.close();process.exitCode=1;}
