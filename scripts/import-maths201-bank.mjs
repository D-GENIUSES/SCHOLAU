/** Reviewed MATHS 201 bank. --check: local validation; default: DB rollback; --apply: publish. */
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = new URL('../supabase/content/maths-201-20261212/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const questions = read('questions.json'), lessons = read('lessons.json');
const held = read('held-for-review.json');
const keys = new Set();
const covered = new Set();
if (questions.length !== 101 || lessons.length !== 9 || held.length !== 3) throw Error('Unexpected inventory');
for (const q of questions) {
  if (keys.has(q.logical_question_key)) throw Error('Duplicate logical key');
  keys.add(q.logical_question_key);
  q.source_numbers.forEach(n => covered.add(n));
  if (q.course_code !== 'MTH 201' || q.pool !== 'learning' || q.answer_format !== 'standard' ||
      JSON.stringify(q.usage) !== '["practice","mock"]' || !q.lesson_title || !q.explanation ||
      !q.source_reference || !q.prompt || q.prompt.length > 2000 || q.explanation.length > 4000 ||
      q.options.length !== 4 || new Set(q.options.map(o => o.body)).size !== 4 ||
      q.options.map(o => o.label).join('') !== 'ABCD' || !q.options.some(o => o.label === q.correct_option)) {
    throw Error(`Invalid question ${q.logical_question_key}`);
  }
}
for (const item of held) {
  if (covered.has(item.number)) throw Error('Held question included');
  covered.add(item.number);
}
if (covered.size !== 107 || [...covered].some(n => n < 1 || n > 107)) throw Error('Incomplete source coverage');
console.log('Validated 101 MCQs, 107 accounted-for source entries, 9 additional topic lessons.');
if (process.argv.includes('--check')) process.exit(0);
const payload = JSON.stringify({ questions, lessons });
if (payload.includes('$bank$')) throw Error('Unsafe SQL delimiter');
const hash = createHash('sha256').update(payload).digest('hex');
const sql = `begin;
do $body$
declare
 bank jsonb := $bank$${payload}$bank$::jsonb;
 actor uuid; course uuid; item jsonb; result jsonb; version_id uuid; rev bigint;
 lesson uuid; module_pos integer; lesson_rows jsonb := '[]'; question_rows jsonb := '[]';
 ids uuid[]; assessment uuid; n integer; entity_type text; fingerprint text;
begin
 perform pg_advisory_xact_lock(hashtextextended('maths201-20261212',0));
 select id into strict course from public.courses where code='MTH 201';
 select user_id into actor from public.user_roles where role='admin' order by user_id limit 1;
 if actor is null then raise exception 'Administrator required'; end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',actor,'role','authenticated','aal','aal1')::text,true);
 select safe_metadata->>'sha256' into fingerprint from private.audit_log
 where action='import_maths201_20261212' order by created_at desc limit 1;
 if fingerprint is not null then
   if fingerprint <> '${hash}' then raise exception 'This bank was previously imported with different content; use an explicit versioned correction'; end if;
   raise notice 'This exact bank is already published'; return;
 end if;
 if exists(select 1 from public.questions q where q.course_id=course and q.logical_key in
   (select value->>'logical_question_key' from jsonb_array_elements(bank->'questions'))) then
   raise exception 'Pre-existing keys without completion audit; inspect before importing';
 end if;
 select position into module_pos from public.modules where course_id=course and title='Additional calculus practice topics';
 if module_pos is null then select coalesce(max(position),0)+1 into module_pos from public.modules where course_id=course; end if;
 for item in select value from jsonb_array_elements(bank->'lessons') loop
   if not exists(select 1 from public.lessons l join public.lesson_versions lv on lv.lesson_id=l.id
     where l.course_id=course and lv.status='published' and lv.title=item->>'title') then
     if exists(select 1 from public.lessons l join public.modules m on m.id=l.module_id
       where l.course_id=course and m.position=module_pos and l.position=(item->>'lesson_position')::int) then
       raise exception 'New topic slot is occupied';
     end if;
     lesson_rows:=lesson_rows || jsonb_build_array(item || jsonb_build_object('module_position',module_pos));
   end if;
 end loop;
 if jsonb_array_length(lesson_rows)>0 then
   result:=public.admin_import_lessons_v1(lesson_rows,false,gen_random_uuid());
   if coalesce(result->>'valid','false')<>'true' then raise exception 'Lesson validation: %',result; end if;
   for item in select value from jsonb_array_elements(result->'created') loop
     version_id:=(item->>'lesson_version_id')::uuid;
     select editorial_revision into rev from public.lesson_versions where id=version_id;
     perform public.admin_editorial_mutate_v1('lesson_version',version_id,rev,'approve',jsonb_build_object('note','Reviewed supporting method summary for supplied MATHS 201 questions.'),gen_random_uuid());
     perform public.admin_editorial_mutate_v1('lesson_version',version_id,rev,'publish','{}',gen_random_uuid());
   end loop;
 end if;
 for item in select value from jsonb_array_elements(bank->'questions') loop
   select count(*),(array_agg(l.id))[1] into n,lesson from public.lessons l join public.lesson_versions lv on lv.lesson_id=l.id
   where l.course_id=course and lv.status='published' and lv.title=item->>'lesson_title';
   if n<>1 then raise exception 'Expected one published topic for %, found %',item->>'lesson_title',n; end if;
   question_rows:=question_rows || jsonb_build_array((item-'lesson_title'-'source_numbers') || jsonb_build_object('lesson_id',lesson));
 end loop;
 result:=public.admin_import_questions_v1(question_rows,false,gen_random_uuid());
 if coalesce(result->>'valid','false')<>'true' or jsonb_array_length(result->'created')<>101 then raise exception 'Question validation: %',result; end if;
 for item in select value from jsonb_array_elements(result->'created') loop
   version_id:=(item->>'question_version_id')::uuid;
   select editorial_revision into rev from public.question_versions where id=version_id;
   perform public.admin_editorial_mutate_v1('question_version',version_id,rev,'approve',jsonb_build_object('note','Reviewed MCQ adaptation: source coverage and answer key checked; antiderivatives verified symbolically; ambiguous entries held separately.'),gen_random_uuid());
   perform public.admin_editorial_mutate_v1('question_version',version_id,rev,'publish','{}',gen_random_uuid());
 end loop;
 select array_agg(qv.id order by q.logical_key) into ids from public.questions q
 join public.question_versions qv on qv.question_id=q.id and qv.status='published'
 where q.course_id=course and q.logical_key in (select value->>'logical_question_key' from jsonb_array_elements(bank->'questions'));
 if cardinality(ids)<>101 then raise exception 'Missing published questions'; end if;
 if (select count(distinct p.question_version_id) from private.topic_quiz_pool(actor,course) p where p.question_version_id=any(ids))<>101 then
   raise exception 'Not all questions are eligible for personal quizzes';
 end if;
 select id into assessment from public.assessments where course_id=course and kind='mock' and title='MATHS 201: Complete topics mock';
 if assessment is not null then raise exception 'Mock title already exists without completion audit'; end if;
 result:=public.admin_upsert_assessment_draft_v1(null,course,'mock','MATHS 201: Complete topics mock',null,40,3600,ids,gen_random_uuid());
 version_id:=(result->>'assessment_version_id')::uuid;
 select editorial_revision into rev from public.assessment_versions where id=version_id;
 perform public.admin_editorial_mutate_v1('assessment_version',version_id,rev,'approve',jsonb_build_object('note','40-question, 60-minute mock drawn from the 101 reviewed source adaptations.'),gen_random_uuid());
 perform public.admin_editorial_mutate_v1('assessment_version',version_id,rev,'publish','{}',gen_random_uuid());
 perform private.audit(actor,'import_maths201_20261212','question_import',null,gen_random_uuid(),null,jsonb_build_object('sha256','${hash}','questions',101,'held',3));
end $body$;
select count(*) as published_questions, count(distinct q.lesson_id) as linked_topics,
 count(*) filter(where k.correct_option_id is not null) as answer_keys,
 count(*) filter(where exists(select 1 from private.topic_quiz_pool(null,q.course_id) p where p.question_version_id=qv.id)) as personal_quiz_eligible
from public.questions q join public.courses c on c.id=q.course_id
join public.question_versions qv on qv.question_id=q.id and qv.status='published'
join private.question_answer_keys k on k.question_version_id=qv.id
where c.code='MTH 201' and q.logical_key like 'maths201-20261212-%';
select a.title,av.question_count,av.duration_seconds,count(aq.question_version_id) as attached_questions
from public.assessments a join public.assessment_versions av on av.assessment_id=a.id and av.status='published'
join public.assessment_questions aq on aq.assessment_version_id=av.id
where a.title='MATHS 201: Complete topics mock' group by a.title,av.question_count,av.duration_seconds;
${process.argv.includes('--apply') ? 'commit' : 'rollback'};`;
const file=join(tmpdir(),`scholau-maths201-${randomUUID()}.sql`);
writeFileSync(file,sql);
try {
  execFileSync('powershell.exe',['-NoProfile','-Command',`& supabase.cmd db query --linked -f '${file.replaceAll("'","''")}'`], {
    cwd:fileURLToPath(new URL('..',import.meta.url)),stdio:'inherit',
  });
} finally { unlinkSync(file); }
console.log(process.argv.includes('--apply') ? 'Published MATHS 201 bank.' : 'Database validation passed; rolled back all changes.');
