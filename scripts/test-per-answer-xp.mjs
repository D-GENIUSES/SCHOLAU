import { createRequire } from 'node:module';
const runtime = createRequire(path.resolve(process.env.XP_TEST_RUNTIME ?? '../.xp-test-runtime', 'package.json'));
const { PGlite } = runtime('@electric-sql/pglite');
const { pgcrypto } = runtime('@electric-sql/pglite/contrib/pgcrypto');
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const db = new PGlite({ extensions: { pgcrypto } });
let stage = 'bootstrap';
try {
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create schema realtime; create schema storage;
create table auth.users (instance_id uuid,id uuid primary key,aud text,role text,email text,encrypted_password text,email_confirmed_at timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz,last_sign_in_at timestamptz,updated_at timestamptz,confirmation_token text,recovery_token text,email_change_token_new text,email_change text);
alter table auth.users add column deleted_at timestamptz, add column is_anonymous boolean, add column banned_until timestamptz;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated,service_role;
grant execute on function auth.uid() to anon,authenticated,service_role;
create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$ select $$;
create schema cron;
create function cron.schedule(text,text,text) returns bigint language sql as $$ select 1::bigint $$;
`);
for (const name of fs.readdirSync(path.join(root,'supabase/migrations')).sort()) {
  if(name.includes('_jobs.sql') || name === '20261022000100_per_answer_xp.sql' || name.endsWith('_assessment_reward_boost.sql')) continue;
  if(process.argv.includes('--base-only') && /mastery_xp|welcome_xp_leaderboards/.test(name)) continue;
  stage = name;
  await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',name),'utf8'));
  console.log('Migration passed:', name);
}
stage='seed';
await db.exec(fs.readFileSync(path.join(root,'supabase/seed.sql'),'utf8'));
console.log('Fixtures seeded.');
if (process.argv.includes('--activity-streaks-only')) {
  stage='activity streak regression tests';
  await (await import('./lib/test-activity-streaks.mjs')).testActivityStreaks(db);
} else {
// Existing awards survive rollout byte-for-byte, and totals are not recalculated.
await db.exec(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
('90000000-0000-4000-8000-000000000047','legacy-xp@test.local',now(),'{"display_name":"Legacy XP","terms_accepted":true,"terms_version":"2026-10-19-draft-1","privacy_version":"2026-10-19-draft-1","age_declaration":"adult"}');
select private.award_points('90000000-0000-4000-8000-000000000047','practice_first','practice','90000000-0000-4000-8000-000000000048','legacy:practice',50);`);
// Game progression uses real ledger writes and the complete migrated schema.
{
 const assert = (await import('node:assert/strict')).default;
 const uid='90000000-0000-4000-8000-000000000047';
 await db.exec(`set request.jwt.claim.sub='${uid}'`);
 const levels=(await db.query('select public.get_puzzle_library_v1() as data')).rows[0].data.levels;
 for(const [ordinal,count] of [[9,12],[10,22],[29,22],[30,32],[49,32],[50,42],[70,52],[90,62]]) {
   const level=levels.find(l=>l.game==='pairs'&&l.ordinal===ordinal);
   assert.equal(level.cells.length,count);
   assert.equal(new Set(level.cells).size,count/2);
 }
 assert.equal(levels.filter(l=>l.game==='pairs').length,100);
 assert.ok(levels.find(l=>l.game==='arrows'&&l.ordinal===1).cells.length>=16);
 const save=async(id,level,moves)=>(await db.query('select public.save_puzzle_run_v1($1,$2,$3::jsonb) as data',[id,level.id,JSON.stringify(moves)])).rows[0].data;
 let sequence=100;
 for(const level of levels) {
   const moves=level.game==='pairs'
    ? [...new Set(level.cells)].flatMap(symbol=>level.cells.flatMap((v,i)=>v===symbol?[i]:[]))
    : level.cells.map((_,i)=>level.cells.length-1-i);
   const id=`91000000-0000-4000-8000-${String(sequence++).padStart(12,'0')}`;
   // More than 256 moves must remain playable on large memory boards.
   if(level.game==='pairs'&&level.ordinal===50){
    const a=0,b=level.cells.findIndex(v=>v!==level.cells[a]);
    moves.unshift(...Array.from({length:150},()=>[a,b]).flat());
   }
   assert.equal((await save(id,level,moves.slice(0,1))).completed,false);
   const before=Number((await db.query("select coalesce(sum(amount),0) as total from public.points_ledger where user_id=$1 and source_type='puzzle'",[uid])).rows[0].total);
   assert.equal((await save(id,level,moves)).completed,true);
   await save(id,level,moves);
   await save(`92000000-0000-4000-8000-${String(sequence).padStart(12,'0')}`,level,moves);
   const after=Number((await db.query("select coalesce(sum(amount),0) as total from public.points_ledger where user_id=$1 and source_type='puzzle'",[uid])).rows[0].total);
   assert.equal(after-before,5+Math.floor((level.game==='pairs'?level.cells.length/2:level.cells.length)/10)*5);
   await db.exec("update private.puzzle_runs set updated_at=now()-interval '2 minutes'");
 }
 console.log('PASS: all game levels solve, Pair milestones and long runs work, XP pays once across retries and replays.');
}
const legacySnapshot = async () => (await db.query(`select
  (select jsonb_agg(to_jsonb(l) order by l.id) from public.points_ledger l) ledger,
  (select jsonb_agg(to_jsonb(p) order by p.user_id) from public.user_points p) balances`)).rows[0];
const before = await legacySnapshot();
stage = '20261022000100_per_answer_xp.sql';
await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',stage),'utf8'));
const assert = (await import('node:assert/strict')).default;
assert.deepEqual(await legacySnapshot(), before);
stage = '20261109201000_assessment_reward_boost.sql';
await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',stage),'utf8'));
assert.deepEqual(await legacySnapshot(), before);
console.log('PASS: both rollouts preserve all historical awards and balances.');

if(!process.argv.includes('--base-only')) console.log('XP access:', (await db.query("select has_function_privilege('anon','public.get_xp_progress_v1()','execute') as guest, has_function_privilege('authenticated','public.get_xp_progress_v1()','execute') as student")).rows);
// Minimal assertions for the existing pgTAP SQL, preserving role and transaction behavior.
await db.exec(`
set search_path=public,extensions;
grant usage on schema extensions to authenticated,anon;
create function extensions.no_plan() returns text language sql as $$ select 'plan'::text $$;
create function extensions.finish() returns setof text language sql as $$ select 'done'::text $$;
create function extensions.ok(value boolean,label text) returns text language sql as $$ select case when value is true then 'ok: ' else 'FAIL: ' end || label $$;
create function extensions.is(actual anycompatible,expected anycompatible,label text) returns text language sql as $$ select case when actual is not distinct from expected then 'ok: ' || label else 'FAIL: ' || label || ' actual=' || coalesce(actual::text,'NULL') || ' expected=' || coalesce(expected::text,'NULL') end $$;
create function extensions.lives_ok(statement text,label text) returns text language plpgsql as $$ begin execute statement; return 'ok: '||label; exception when others then return 'FAIL: '||label||' '||sqlerrm; end $$;
create function extensions.throws_ok(statement text,expected_code text,expected_message text,label text) returns text language plpgsql as $$ begin execute statement; return 'FAIL: '||label||' (did not throw)'; exception when others then return case when sqlstate=expected_code and (expected_message is null or sqlerrm=expected_message) then 'ok: '||label else 'FAIL: '||label||' '||sqlstate||' '||sqlerrm end; end $$;
create function extensions.fk_ok(s text,t text,cols text[],rs text,rt text,rcols text[],label text) returns text language sql as $$
  select extensions.ok(exists(select 1 from pg_constraint c where c.contype='f' and c.conrelid=to_regclass(s||'.'||t) and c.confrelid=to_regclass(rs||'.'||rt)
    and array(select a.attname::text from unnest(c.conkey) with ordinality k(n,i) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.n order by k.i)=cols
    and array(select a.attname::text from unnest(c.confkey) with ordinality k(n,i) join pg_attribute a on a.attrelid=c.confrelid and a.attnum=k.n order by k.i)=rcols),label)
$$;
grant execute on function extensions.no_plan(),extensions.finish(),extensions.ok(boolean,text),extensions.is(anycompatible,anycompatible,text),extensions.lives_ok(text,text),extensions.throws_ok(text,text,text,text),extensions.fk_ok(text,text,text[],text,text,text[],text) to authenticated,anon;
`);
let passed=0,failed=0;
for(const name of fs.readdirSync(path.join(root,'supabase/tests/database')).sort()) {
  if (!['04_', '05_', '06_', '08_', '47_'].some(prefix => name.startsWith(prefix))) continue;
  stage=name;
  let script=fs.readFileSync(path.join(root,'supabase/tests/database',name),'utf8').replace(/create extension if not exists pgtap with schema extensions;/g,'');
  script = script.replace(/^\\ir (.+)$/gm, (_, relative) => fs.readFileSync(path.resolve(root, 'supabase/tests/database', relative.trim()), 'utf8'));
  const results=await db.exec(script);
  for(const r of results) for(const row of r.rows) for(const value of Object.values(row)) {
    if(typeof value==='string' && value.startsWith('ok: ')) passed++;
    if(typeof value==='string' && value.startsWith('FAIL: ')) {failed++; console.log(name,value);}
  }
  console.log('Test file completed:',name);
}
console.log(JSON.stringify({passed,failed}));
if(failed) process.exitCode=1;
}
} catch(e) {
console.error('Failed during',stage,':', e.message, e.detail??'', e.where??'');
if(e.position && e.query) console.error('At SQL:',e.query.slice(Math.max(0,Number(e.position)-160),Number(e.position)+160));
process.exitCode=1;
} finally { await db.close(); }
