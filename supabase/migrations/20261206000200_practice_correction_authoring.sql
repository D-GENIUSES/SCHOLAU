begin;

-- Invalidate editorial approvals when private feedback changes, just as answer-key edits do.
create function private.practice_correction_revision() returns trigger
language plpgsql security definer set search_path='' as $$
declare version_id uuid;
begin
  version_id:=case when tg_op='DELETE' then old.question_version_id else new.question_version_id end;
  perform 1 from public.question_versions where id=version_id for update;
  -- Published content remains immutable; its separately stored enrichment has its own audit event.
  update public.question_versions set editorial_revision=editorial_revision+1 where id=version_id and status='draft';
  return null;
end $$;
revoke all on function private.practice_correction_revision() from public,anon,authenticated;
create trigger editorial_child_revision after insert or update or delete on private.question_option_explanations
for each row execute function private.practice_correction_revision();
create trigger editorial_child_revision after insert or update or delete on private.question_note_references
for each row execute function private.practice_correction_revision();

do $$ declare definition text; marker text; begin
  definition:=pg_get_functiondef('public.admin_editorial_item_v1(text,uuid)'::regprocedure);
  marker:='jsonb_agg(to_jsonb(o) order by o.position)';
  if position(marker in definition)=0 then raise exception 'Editorial options marker missing'; end if;
  definition:=replace(definition,marker,$new$jsonb_agg(to_jsonb(o)||jsonb_build_object('explanation',(select e.explanation from private.question_option_explanations e where e.question_version_id=o.question_version_id and e.option_id=o.id)) order by o.position)$new$);
  definition:=replace(definition,'''answer'',(select to_jsonb(k)', '''note_references'',private.practice_correction(v.id)->''note_references'',''answer'',(select to_jsonb(k)');
  execute definition;

  definition:=pg_get_functiondef('public.admin_editorial_mutate_v1(text,uuid,bigint,text,jsonb,uuid)'::regprocedure);
  marker:='if pos=(p_data->>''correct_position'')::int then correct_id:=option_id; end if;';
  if position(marker in definition)=0 then raise exception 'Editorial save marker missing'; end if;
  definition:=replace(definition,marker,$new$
    if nullif(btrim(opt->>'explanation'),'') is not null then
      insert into private.question_option_explanations values(p_id,option_id,btrim(opt->>'explanation'));
    end if;
    if pos=(p_data->>'correct_position')::int then correct_id:=option_id; end if;$new$);
  marker:='if opt->>''id''=doc->''answer''->>''correct_option_id'' then correct_id:=option_id; end if;';
  if position(marker in definition)=0 then raise exception 'Editorial clone marker missing'; end if;
  definition:=replace(definition,marker,$new$
    if nullif(btrim(opt->>'explanation'),'') is not null then
      insert into private.question_option_explanations values(new_id,option_id,btrim(opt->>'explanation'));
    end if;
    if opt->>'id'=doc->'answer'->>'correct_option_id' then correct_id:=option_id; end if;$new$);
  marker:='delete from private.question_answer_keys where question_version_id=p_id;';
  definition:=replace(definition,marker,$new$
   delete from private.question_note_references where question_version_id=p_id;
   insert into private.question_note_references
     select p_id,(r->>'lesson_version_id')::uuid,r->>'section_id' from jsonb_array_elements(coalesce(p_data->'note_references','[]'::jsonb)) r;
   delete from private.question_answer_keys where question_version_id=p_id;$new$);
  marker:='insert into public.question_versions select (jsonb_populate_record(null::public.question_versions,doc)).*;';
  definition:=replace(definition,marker,marker||' insert into private.question_note_references select new_id,lesson_version_id,section_id from private.question_note_references where question_version_id=p_id;');
  execute definition;

  -- Persist imported explanations using the labels of the newly allocated option IDs.
  definition:=pg_get_functiondef('public.admin_import_questions_v1(jsonb,boolean,uuid)'::regprocedure);
  marker:='insert into private.question_answer_keys (question_version_id, correct_option_id, explanation)';
  if position(marker in definition)=0 then raise exception 'Question import marker missing'; end if;
  definition:=replace(definition,marker,$new$
    insert into private.question_option_explanations(question_version_id,option_id,explanation)
      select v_version_id,o.id,btrim(v.value->>'explanation')
      from public.question_options o join jsonb_array_elements(v_options) v(value) on o.label=v.value->>'label'
      where o.question_version_id=v_version_id and nullif(btrim(v.value->>'explanation'),'') is not null;
    insert into private.question_answer_keys (question_version_id, correct_option_id, explanation)$new$);
  execute definition;
end $$;

-- Reviewable backfills enrich existing immutable versions without changing answers or attempts.
create function public.admin_save_practice_correction_v1(p_version uuid,p_options jsonb,p_references jsonb,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); item jsonb; before_value jsonb;
begin
  perform private.require_request_key(p_request_key);
  perform 1 from public.question_versions where id=p_version for update;
  if not found then perform private.raise_error('NOT_FOUND'); end if;
  if jsonb_typeof(p_options) is distinct from 'array' or jsonb_typeof(p_references) is distinct from 'array'
    or jsonb_array_length(p_references)>20 then perform private.raise_error('VALIDATION_FAILED'); end if;
  if jsonb_array_length(p_options)<>(select count(*) from public.question_options where question_version_id=p_version)
    or jsonb_array_length(p_options)<>(select count(distinct x->>'id') from jsonb_array_elements(p_options) x)
    or exists(select 1 from jsonb_array_elements(p_options) x where
      not exists(select 1 from public.question_options o where o.question_version_id=p_version and o.id::text=x->>'id' and o.body=x->>'body')
      or coalesce(length(btrim(x->>'explanation')),0) not between 1 and 4000) then
    perform private.raise_error('VALIDATION_FAILED','Provide a reviewed explanation for each exact option.');
  end if;
  before_value:=private.practice_correction(p_version);
  delete from private.question_option_explanations where question_version_id=p_version;
  insert into private.question_option_explanations select p_version,(x->>'id')::uuid,btrim(x->>'explanation') from jsonb_array_elements(p_options) x;
  delete from private.question_note_references where question_version_id=p_version;
  for item in select value from jsonb_array_elements(p_references) loop
    if jsonb_array_length(public.resolve_practice_notes_v1(jsonb_build_array(item))->'notes')<>1 then
      perform private.raise_error('VALIDATION_FAILED','The referenced note section is unavailable.');
    end if;
    insert into private.question_note_references values(p_version,(item->>'lesson_version_id')::uuid,item->>'section_id');
  end loop;
  perform private.audit(actor,'practice_correction_backfill','question_version',p_version,p_request_key,null,jsonb_build_object('before',before_value,'after',private.practice_correction(p_version)));
  return private.envelope(private.practice_correction(p_version),p_request_key);
end $$;
revoke all on function public.admin_save_practice_correction_v1(uuid,jsonb,jsonb,uuid) from public,anon;
grant execute on function public.admin_save_practice_correction_v1(uuid,jsonb,jsonb,uuid) to authenticated;

commit;
