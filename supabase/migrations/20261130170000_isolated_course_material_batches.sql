-- Reuse the reviewed course importer while preserving each previous import's
-- assessment/version journal. Different batches must never replace one another.
create table private.course_material_import_batches (
  course_id uuid not null references public.courses(id),
  batch_key text not null check (batch_key ~ '^[a-z0-9_-]{1,100}$'),
  sync_state jsonb not null,
  primary key (course_id, batch_key)
);
alter table private.course_material_import_batches enable row level security;
revoke all on private.course_material_import_batches from public, anon, authenticated;

create function public.admin_sync_course_material_batch_v1(
  p_batch_key text, p_bundle jsonb, p_dry_run boolean default true, p_publish boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_course uuid;
  v_original jsonb;
  v_batch jsonb;
  v_result jsonb;
begin
  perform private.require_admin();
  if p_batch_key is null or p_batch_key !~ '^[a-z0-9_-]{1,100}$' then
    perform private.raise_error('VALIDATION_FAILED', 'Choose a valid material batch key.');
  end if;
  select id into v_course from public.courses where code=p_bundle->>'course_code';
  if v_course is null then perform private.raise_error('VALIDATION_FAILED', 'Unknown course code.'); end if;
  perform pg_advisory_xact_lock(hashtextextended('course-material-sync:' || v_course::text, 0));
  select to_jsonb(s) into v_original from private.course_material_sync s where course_id=v_course;
  select sync_state into v_batch from private.course_material_import_batches
    where course_id=v_course and batch_key=p_batch_key;
  delete from private.course_material_sync where course_id=v_course;
  if v_batch is not null then
    insert into private.course_material_sync select * from jsonb_populate_record(null::private.course_material_sync, v_batch);
  end if;
  v_result := public.admin_sync_course_materials_v1(p_bundle,p_dry_run,p_publish);
  if not p_dry_run and v_result->>'valid'='true' then
    insert into private.course_material_import_batches(course_id,batch_key,sync_state)
      select v_course,p_batch_key,to_jsonb(s) from private.course_material_sync s where course_id=v_course
      on conflict(course_id,batch_key) do update set sync_state=excluded.sync_state;
  end if;
  delete from private.course_material_sync where course_id=v_course;
  if v_original is not null then
    insert into private.course_material_sync select * from jsonb_populate_record(null::private.course_material_sync, v_original);
  end if;
  return v_result;
end $$;
revoke all on function public.admin_sync_course_material_batch_v1(text,jsonb,boolean,boolean) from public,anon;
grant execute on function public.admin_sync_course_material_batch_v1(text,jsonb,boolean,boolean) to authenticated;
