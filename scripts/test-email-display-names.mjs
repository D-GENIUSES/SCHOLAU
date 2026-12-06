import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEditorialTestDatabase } from './lib/editorial-test-db.mjs';

const { db } = await createEditorialTestDatabase();
try {
  for (const [email, expected] of [
    ['john.doe123@example.com', 'John Doe'],
    ['ada_22obi+school9@example.com', 'Ada Obi'],
    ['jane99@example.com', 'Jane'],
    ['12345@example.com', 'Learner'],
    [null, 'Learner'],
  ]) {
    assert.equal((await db.query('select private.email_display_name($1) name', [email])).rows[0].name, expected);
  }
  const legal = { terms_accepted: true, terms_version: '2026-10-19-draft-1', privacy_version: '2026-10-19-draft-1', age_declaration: 'adult' };
  const create = async (suffix, email, metadata, confirmed = true) => {
    const id = `97000000-0000-4000-8000-${String(suffix).padStart(12,'0')}`;
    await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,$3,$4)', [id,email,confirmed ? new Date().toISOString() : null,JSON.stringify({...legal,...metadata})]);
    return id;
  };
  const name = async id => (await db.query('select display_name from public.profiles where id=$1',[id])).rows[0]?.display_name;
  const generated = await create(1,'john.doe123@example.com',{username:'student_3226c123456789ab',display_name:'student_3226c123456789ab'});
  assert.equal(await name(generated),'John Doe');
  const chosen = await create(2,'ada123@example.com',{display_name:'Ada the Great'});
  assert.equal(await name(chosen),'Ada the Great');
  const pending = await create(3,'jane99@example.com',{username:'student_123456789abcdef0'},false);
  assert.equal(await name(pending),undefined);
  await db.query('update auth.users set email_confirmed_at=now() where id=$1',[pending]);
  assert.equal(await name(pending),'Jane');
  await db.query("update public.profiles set display_name='Student 3226c' where id=$1",[generated]);
  const migration = readFileSync('supabase/migrations/20261206000100_email_default_display_names.sql','utf8');
  await db.exec(migration.slice(migration.indexOf('update public.profiles p')));
  assert.equal(await name(generated),'John Doe');
  assert.equal(await name(chosen),'Ada the Great');
  assert.equal((await db.query('select username from public.friend_handles where user_id=$1',[generated])).rows[0].username,'student_3226c123456789ab');
  console.log('Passed: email cleanup, generated-name repair, chosen-name preservation, verified signup and unchanged handles.');
} finally { await db.close(); }
