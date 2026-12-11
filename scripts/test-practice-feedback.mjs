import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
process.env.LECTURER_TEST_RUNTIME ??= resolve('../.xp-test-runtime');
const {createTopicQuizTestDatabase}=await import('./test-topic-quizzes-database.mjs');
const {db,id,query,login,students,offering,topics,admin}=await createTopicQuizTestDatabase();
const rpc=async(name,args=[]) => (await query(`select public.${name}(${args.map((_,i)=>`$${i+1}`).join(',')}) value`,args))[0].value;
try {
  // Bring the minimal fixture up to the battle correction contract without unrelated product migrations.
  await db.exec("alter table public.battle_questions add column if not exists option_order uuid[] not null default '{}'; alter table public.battle_answers add column if not exists text_answer text;");
  await db.exec(readFileSync('supabase/migrations/20261028001100_battle_question_corrections.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/20261206000100_practice_option_corrections.sql','utf8'));
  await db.exec("insert into private.question_option_explanations select question_version_id,id,'Reviewed explanation for option '||body from public.question_options");
  await login(students[0]);
  const attempt=await rpc('start_topic_quiz_v1',[offering,[topics[0],topics[1]],4,id(7010)]);
  assert.ok(attempt.questions.every(q=>q.feedback===null));
  assert.ok(!JSON.stringify(attempt).includes('Reviewed explanation'));
  const reloaded=await rpc('get_attempt_result_v1',[attempt.attempt_id]);
  assert.deepEqual(reloaded.questions.map(q=>q.options),attempt.questions.map(q=>q.options));
  await assert.rejects(()=>rpc('check_review_answer_v1',[attempt.attempt_id,attempt.questions[0].question_version_id,attempt.questions[0].options[0].id,id(7011)]),/FORBIDDEN/);
  await db.exec('reset role');
  const keys=await query('select aq.question_version_id,k.correct_option_id from public.attempt_questions aq join private.question_answer_keys k using(question_version_id) where aq.attempt_id=$1 order by aq.position',[attempt.attempt_id]);
  await login(students[0]);
  const first=attempt.questions[0],second=attempt.questions[1];
  const wrong=second.options.find(o=>o.id!==keys[1].correct_option_id).id;
  await rpc('save_attempt_answers_v1',[attempt.attempt_id,[{question_version_id:first.question_version_id,option_id:keys[0].correct_option_id,answer_revision:1},{question_version_id:second.question_version_id,option_id:wrong,answer_revision:1}],id(7012)]);
  assert.ok(!JSON.stringify(await rpc('get_attempt_result_v1',[attempt.attempt_id])).includes('Reviewed explanation'));
  const result=await rpc('submit_attempt_v1',[attempt.attempt_id,null,id(7013)]);
  for(const q of result.questions) {
    assert.ok(q.feedback);
    assert.deepEqual(q.options,attempt.questions.find(x=>x.question_version_id===q.question_version_id).options);
    for(const o of q.options) assert.equal(q.feedback.option_explanations[o.id],`Reviewed explanation for option ${o.body}`);
  }
  assert.equal(result.questions[0].feedback.is_correct,true);
  assert.equal(result.questions[1].feedback.is_correct,false);
  assert.equal(result.questions[2].saved,null);
  await login(students[1]);
  await assert.rejects(()=>rpc('get_attempt_result_v1',[attempt.attempt_id]),/NOT_FOUND|FORBIDDEN/);
  // Immediate review: only checked questions reveal their private corrections, including after reload.
  await login(students[0]);
  const review=await rpc('start_topic_quiz_v1',[offering,[topics[1]],2,id(7020)]);
  await db.exec('reset role');
  await db.query("update public.assessment_attempts set feedback_mode='immediate' where id=$1",[review.attempt_id]);
  await login(students[0]);
  const checked=await rpc('check_review_answer_v1',[review.attempt_id,review.questions[0].question_version_id,review.questions[0].options[0].id,id(7021)]);
  assert.equal(Object.keys(checked.option_explanations).length,4);
  const resumed=await rpc('get_attempt_result_v1',[review.attempt_id]);
  assert.ok(resumed.questions[0].feedback.option_explanations);
  assert.equal(resumed.questions[1].feedback,null);
  console.log('PASS: hidden active feedback, after-submit correct/wrong/skipped corrections, stable shuffle order, owner-only access, and immediate-review reload.');
} catch(error) { console.error(error.message,error.detail ?? '',error.where ?? ''); process.exitCode=1; }
finally { await db.close(); }
