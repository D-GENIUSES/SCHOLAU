import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
const runtime = createRequire(resolve(process.env.XP_TEST_RUNTIME ?? '../.xp-test-runtime', 'package.json'));
const { PGlite } = runtime('@electric-sql/pglite');
const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema private; create schema cron;
    create function cron.schedule(text,text,text) returns integer language sql as $$select 1$$;
    create function private.push_allowed(uuid) returns boolean language sql as $$select true$$;
    create function private.lagos_date(timestamptz) returns date language sql as $$select ($1 at time zone 'Africa/Lagos')::date$$;
    create table auth.users(id uuid primary key,email text,created_at timestamptz,email_confirmed_at timestamptz,
      deleted_at timestamptz,banned_until timestamptz,last_sign_in_at timestamptz,raw_user_meta_data jsonb);
    create table profiles(id uuid primary key,deactivated_at timestamptz,registration_kind text default 'student',
      university_id uuid,faculty_id uuid,department_id uuid,level_id uuid,academic_period_id uuid,semester_id uuid);
    create table user_roles(user_id uuid,role text);
    create table private.pending_registrations(user_id uuid,kind text);
    create table private.welcome_email_events(user_id uuid);
    create table push_tokens(user_id uuid);
    create table private.notification_preferences(user_id uuid,configured boolean);
    create table private.user_presence(user_id uuid,seen_at timestamptz);
    create table activity_events(user_id uuid,local_date date,created_at timestamptz);
  `);
  for (const file of ['20261107204712_engagement_reminder_emails_jobs.sql','20261205000100_academic_onboarding_email_jobs.sql']) {
    await db.exec(readFileSync(`supabase/migrations/${file}`,'utf8'));
  }
  await db.exec(`update private.engagement_email_config set starts_at=now()-interval '30 days'`);
  const ids = Array.from({length:12},(_,i)=>`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
  for (const id of ids) {
    await db.query(`insert into auth.users values($1,'test@example.invalid',now()-interval '6 hours',now(),null,null,now(),'{}');`,[id]);
    await db.query('insert into profiles(id) values($1)',[id]);
    await db.query("insert into user_roles values($1,'student')",[id]);
    await db.query('insert into private.welcome_email_events values($1)',[id]);
  }
  const update = (sql,i) => db.query(sql,[ids[i]]);
  await update("update auth.users set created_at=now()-interval '4 hours' where id=$1",1);
  await update("update auth.users set created_at=now()-interval '8 days' where id=$1",2);
  await update("update profiles set university_id=id,faculty_id=id,department_id=id,level_id=id,academic_period_id=id,semester_id=id where id=$1",3);
  const metadata = {academic_profile:{universitySlug:'outside-catalogue',faculty:'Science',department:'Computing',currentSemester:'first'}};
  await db.query('update auth.users set raw_user_meta_data=$2 where id=$1',[ids[4],JSON.stringify(metadata)]);
  await update('update auth.users set email_confirmed_at=null where id=$1',5);
  await update('update profiles set deactivated_at=now() where id=$1',6);
  await update("update profiles set registration_kind='lecturer_applicant' where id=$1",7);
  await update('insert into private.engagement_email_opt_outs values($1)',8);
  await update("update auth.users set banned_until=now()+interval '1 day' where id=$1",9);
  await update("insert into private.pending_registrations values($1,'google_lecturer')",10);
  await update("update auth.users set raw_user_meta_data='{\"academic_profile\":{\"faculty\":\"Science\"}}' where id=$1",11);
  const candidates = (await db.query('select * from private.engagement_email_candidates(now())')).rows;
  assert.deepEqual(candidates.filter(x=>x.kind==='academic').map(x=>x.user_id).sort(),[ids[0],ids[11]].sort());
  assert.ok(!candidates.some(x=>x.kind==='notifications' && x.user_id===ids[0]));
  assert.ok(candidates.some(x=>x.kind==='notifications' && x.user_id===ids[4]));
  const jobs = (await db.query('select * from claim_engagement_emails_v1()')).rows;
  const job = jobs.find(x=>x.kind==='academic' && x.email==='test@example.invalid');
  assert.ok(job);
  assert.equal((await db.query('select * from claim_engagement_emails_v1()')).rows.length,0,'claim lease prevents duplicates');
  await db.query("select finish_engagement_email_v1($1,$2,'sent')",[job.id,job.attempt]);
  await db.exec("update private.engagement_email_jobs set next_attempt_at=now()-interval '1 minute'");
  // Complete every unfinished academic profile between claim and retry.
  await db.exec('update profiles set university_id=id,faculty_id=id,department_id=id,level_id=id,academic_period_id=id,semester_id=id');
  assert.ok(!(await db.query('select * from claim_engagement_emails_v1()')).rows.some(x=>x.kind==='academic'));
  assert.equal((await db.query("select count(*)::int n from private.engagement_email_jobs where kind='academic' and state='skipped'")).rows[0].n,1);
  assert.equal((await db.query("select count(*)::int n from private.engagement_email_jobs where kind='academic'")).rows[0].n,2,'one job per signup');
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select * from public.claim_engagement_emails_v1()'),/permission denied/);
  console.log('Academic reminder eligibility, exclusions, notification suppression, deduplication, completion recheck and permissions passed.');
} finally { await db.close(); }

// Execute the real worker with mocked HTTP endpoints; no email is sent by tests.
const { runInNewContext } = await import('node:vm');
const { webcrypto } = await import('node:crypto');
const require = createRequire(import.meta.url);
const ts = require('typescript');
let handler;
const sent = [];
const finishes = [];
const worker = ts.transpileModule(readFileSync('supabase/functions/engagement-email/index.ts','utf8'), {
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},
}).outputText;
runInNewContext(worker, {
  Deno:{env:{get:key=>({SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-service',WELCOME_WEBHOOK_SECRET:'test-secret',RESEND_API_KEY:'test-resend'}[key])},serve:fn=>{handler=fn;}},
  crypto:webcrypto,TextEncoder,Response,URL,AbortSignal,console,
  fetch:async (url,options)=>{
    if(url.endsWith('/claim_engagement_emails_v1')) return Response.json([{id:'00000000-0000-4000-8000-000000000001',kind:'academic',email:'recipient@example.invalid',attempt:1}]);
    if(url==='https://api.resend.com/emails') { sent.push(JSON.parse(options.body)); assert.ok(options.headers['Idempotency-Key']); return Response.json({id:'mock'}); }
    if(url.endsWith('/finish_engagement_email_v1')) {finishes.push(JSON.parse(options.body)); return new Response(null,{status:204});}
    throw new Error('Unexpected URL');
  },
});
assert.equal((await handler(new Request('https://test.invalid',{method:'POST'}))).status,401);
const result = await handler(new Request('https://test.invalid',{method:'POST',headers:{'x-welcome-webhook-secret':'test-secret'}}));
assert.equal(result.status,200);
assert.equal(sent.length,1);
assert.match(sent[0].text,/Hello, we noticed you signed up earlier/);
assert.match(sent[0].text,/https:\/\/scholau.com\/onboarding/);
assert.match(sent[0].html,/Unsubscribe/);
assert.equal(finishes[0].p_outcome,'sent');
console.log('Worker authentication, academic email copy, onboarding link, unsubscribe and delivery acknowledgement passed.');
