-- Read-only live publication verification for this batch.
select c.code,
  (select count(*) from jsonb_array_elements_text(b.sync_state->'lesson_versions') ids(id)
    join public.lesson_versions v on v.id=ids.id::uuid where v.status='published') as published_lessons,
  (select count(*) from jsonb_array_elements_text(b.sync_state->'question_versions') ids(id)
    join public.question_versions v on v.id=ids.id::uuid where v.status='published') as published_questions,
  (select count(*) from jsonb_array_elements_text(b.sync_state->'assessment_versions') ids(id)
    join public.assessment_versions v on v.id=ids.id::uuid where v.status='published') as published_assessments,
  (select count(*) from jsonb_array_elements_text(b.sync_state->'material_hashes') hashes(sha)
    join private.course_materials m on m.course_id=c.id and m.sha256=hashes.sha where m.published) as published_materials,
  (b.sync_state->>'published')::boolean as batch_published
from private.course_material_import_batches b join public.courses c on c.id=b.course_id
where b.batch_key='computing-20261130' order by c.code;
