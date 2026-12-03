import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
const runtime = createRequire(resolve(process.env.XP_TEST_RUNTIME ?? '../.xp-test-runtime', 'package.json'));
const { PGlite } = runtime('@electric-sql/pglite');
const db = new PGlite();
const existing = '00000000-0000-4000-8000-000000000001';
const newcomer = '00000000-0000-4000-8000-000000000002';
try {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema private;
    create table public.profiles(id uuid primary key, avatar_setup_completed boolean not null default false);
    create function private.require_user() returns uuid language sql as $$select current_setting('test.user')::uuid$$;
    create function private.assert_client_supported() returns void language sql as $$select$$;
    insert into public.profiles values('${existing}',true);`);
  await db.exec(readFileSync('supabase/migrations/20261203000500_product_tour.sql', 'utf8'));
  const status = async id => {
    await db.query("select set_config('test.user',$1,false)", [id]);
    return (await db.query('select public.get_product_tour_v1() as value')).rows[0].value;
  };
  assert.deepEqual(await status(existing), {completed:true,profile_ready:true});
  await db.exec(`insert into public.profiles(id) values('${newcomer}')`);
  assert.deepEqual(await status(newcomer), {completed:false,profile_ready:false});
  await db.exec(`update public.profiles set avatar_setup_completed=true where id='${newcomer}'`);
  assert.deepEqual(await status(newcomer), {completed:false,profile_ready:true});
  await db.exec('select public.complete_product_tour_v1(); select public.complete_product_tour_v1()');
  assert.deepEqual(await status(newcomer), {completed:true,profile_ready:true});
  assert.deepEqual(await status(existing), {completed:true,profile_ready:true});
  for (const fn of ['get_product_tour_v1()', 'complete_product_tour_v1()']) {
    const permission = (await db.query('select has_function_privilege($1,$2,\'EXECUTE\') as allowed', ['anon', fn])).rows[0];
    assert.equal(permission.allowed, false);
  }
  console.log('Product tour: existing/new accounts, profile sequencing, completion, idempotency and anonymous access passed.');
} finally { await db.close(); }
