import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createEditorialTestDatabase } from './lib/editorial-test-db.mjs';

const { db, admin, student, course, mod, login, rpc } = await createEditorialTestDatabase();
try {
  const qid=randomUUID(), qv=randomUUID(), a=randomUUID(), b=randomUUID();
  await db.query("insert into public.questions(id,course_id,pool,logical_key) values($1,$2,'learning','correction-test')",[qid,course]);
  await db.query("insert into public.question_versions(id,question_id,version,prompt,difficulty,usage,source_reference) values($1,$2,1,'What is 2 + 2?','beginner',array['practice','review'],'Arithmetic')",[qv,qid]);
  await db.query("insert into public.question_options(id,question_version_id,label,body,position) values($1,$3,'A','4',1),($2,$3,'B','5',2)",[a,b,qv]);
  await db.query("insert into private.question_answer_keys(question_version_id,correct_option_id,explanation) values($1,$2,'Adding two pairs gives four.')",[qv,a]);
  await login(student);
  await assert.rejects(()=>db.query('select * from private.question_option_explanations'),/permission denied/);
  await assert.rejects(()=>db.query('select private.practice_correction($1)',[qv]),/permission denied/);
  await assert.rejects(()=>rpc('admin_save_practice_correction_v1',[qv,[],[],randomUUID()]),/FORBIDDEN/);
  await login(admin);
  const options=[{id:a,body:'4',explanation:'Two objects plus two more objects make four objects.'},{id:b,body:'5',explanation:'Five is one more than the total of the two pairs. It would require adding three to two.'}];
  await assert.rejects(()=>rpc('admin_save_practice_correction_v1',[qv,[options[0]],[],randomUUID()]),/VALIDATION_FAILED/);
  await assert.rejects(()=>rpc('admin_save_practice_correction_v1',[qv,[options[0],options[0]],[],randomUUID()]),/VALIDATION_FAILED/);
  const saved=await rpc('admin_save_practice_correction_v1',[qv,options,[],randomUUID()]);
  assert.equal(saved.option_explanations[b],options[1].explanation);
  let item=await rpc('admin_editorial_item_v1',['question_version',qv]);
  assert.equal(item.document.options[1].explanation,options[1].explanation);
  await rpc('admin_editorial_mutate_v1',['question_version',qv,item.item.revision,'approve',{},randomUUID()]);
  await rpc('admin_editorial_mutate_v1',['question_version',qv,item.item.revision,'publish',{},randomUUID()]);
  // Published version enrichment is allowed without changing option IDs, bodies or grading.
  await rpc('admin_save_practice_correction_v1',[qv,options,[],randomUUID()]);
  item=await rpc('admin_editorial_item_v1',['question_version',qv]);
  const clone=await rpc('admin_editorial_mutate_v1',['question_version',qv,item.item.revision,'clone',{},randomUUID()]);
  assert.equal(clone.document.options[1].explanation,options[1].explanation);
  assert.notEqual(clone.document.options[1].id,b);

  await db.exec('reset role');
  const lesson=(await db.query('select id from public.lessons where module_id=$1 order by position limit 1',[mod])).rows[0].id;
  const lv=(await db.query('select id from public.lesson_versions where lesson_id=$1',[lesson])).rows[0].id;
  await db.query(`update public.lesson_versions set blocks='[{"type":"heading","text":"Addition"},{"type":"paragraph","text":"Two pairs contain four objects."}]' where id=$1`,[lv]);
  await login(admin);
  let li=await rpc('admin_editorial_item_v1',['lesson_version',lv]);
  await rpc('admin_editorial_mutate_v1',['lesson_version',lv,li.item.revision,'approve',{},randomUUID()]);
  await rpc('admin_editorial_mutate_v1',['lesson_version',lv,li.item.revision,'publish',{},randomUUID()]);
  const ref={lesson_id:lesson,lesson_version_id:lv,section_id:'section-1'};
  assert.equal((await rpc('resolve_practice_notes_v1',[[ref]])).notes[0].section_title,'Addition');
  assert.equal((await rpc('resolve_practice_notes_v1',[[{...ref,section_id:'missing'}]])).notes.length,0);
  assert.equal((await rpc('resolve_practice_notes_v1',[[{...ref,lesson_version_id:randomUUID()}]])).notes.length,0);
  await rpc('admin_save_practice_correction_v1',[qv,options,[ref],randomUUID()]);
  await login(student);
  assert.equal((await rpc('resolve_practice_notes_v1',[[ref]])).notes.length,0,'Unenrolled users get no link');

  // All production migrations were applied by the fixture. Audit the persisted seed inventory too.
  await db.exec('reset role');
  const coverage=(await db.query("select count(*)::int total,count(*) filter(where complete)::int complete from private.practice_correction_coverage where status='published'")).rows[0];
  console.log('Practice correction storage, permissions, review/clone, publication, and exact note resolution passed.',coverage);
} finally { await db.close(); }
