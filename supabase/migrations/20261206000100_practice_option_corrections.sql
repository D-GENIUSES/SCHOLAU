begin;

-- Feedback is private. In particular, question_options.steps remains question content.
create table private.question_option_explanations (
  question_version_id uuid not null references public.question_versions(id),
  option_id uuid not null,
  explanation text not null check(length(btrim(explanation)) between 1 and 4000),
  primary key(question_version_id, option_id),
  foreign key(option_id, question_version_id) references public.question_options(id, question_version_id) on delete cascade
);
create table private.question_note_references (
  question_version_id uuid not null references public.question_versions(id),
  lesson_version_id uuid not null references public.lesson_versions(id),
  section_id text not null check(length(section_id) between 1 and 120),
  primary key(question_version_id, lesson_version_id, section_id)
);
alter table private.question_option_explanations enable row level security;
alter table private.question_note_references enable row level security;
revoke all on private.question_option_explanations, private.question_note_references from public, anon, authenticated;

create function private.practice_correction(p_version uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'option_explanations',coalesce((select jsonb_object_agg(e.option_id::text,e.explanation)
      from private.question_option_explanations e where e.question_version_id=p_version),'{}'::jsonb),
    'note_references',coalesce((select jsonb_agg(jsonb_build_object('lesson_id',v.lesson_id,
      'lesson_version_id',r.lesson_version_id,'section_id',r.section_id) order by r.lesson_version_id,r.section_id)
      from private.question_note_references r join public.lesson_versions v on v.id=r.lesson_version_id
      where r.question_version_id=p_version),'[]'::jsonb))
$$;
revoke all on function private.practice_correction(uuid) from public,anon,authenticated;

-- Links are resolved at display time, against the exact published version and current enrollment.
create function public.resolve_practice_notes_v1(p_references jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.require_user();
  if jsonb_typeof(p_references) is distinct from 'array' or jsonb_array_length(p_references)>20 then
    perform private.raise_error('VALIDATION_FAILED','Invalid note references.');
  end if;
  select coalesce(jsonb_agg(note order by note->>'lesson_title',note->>'section_id'),'[]'::jsonb) into result from (
    select distinct jsonb_build_object('lesson_id',l.id,'lesson_version_id',v.id,
      'section_id',coalesce(nullif(b.value->>'section_id',''),'section-'||b.n),
      'lesson_title',v.title,'section_title',coalesce(nullif(b.value->>'title',''),
        case when b.value->>'type'='heading' then b.value->>'text' end,'Section '||b.n)) note
    from jsonb_array_elements(p_references) r
    join public.lesson_versions v on v.id::text=r->>'lesson_version_id' and v.status='published'
    join public.lessons l on l.id=v.lesson_id and l.id::text=r->>'lesson_id'
    join public.courses c on c.id=l.course_id and c.active
    cross join lateral jsonb_array_elements(v.blocks) with ordinality b(value,n)
    where coalesce(nullif(b.value->>'section_id',''),'section-'||b.n)=r->>'section_id'
      and b.value->>'type'<>'checkpoint'
      and (authz.is_enrolled_in_course(l.course_id) or authz.is_admin())
  ) valid;
  return private.envelope(jsonb_build_object('notes',result));
end $$;
revoke all on function public.resolve_practice_notes_v1(jsonb) from public,anon;
grant execute on function public.resolve_practice_notes_v1(jsonb) to authenticated;

-- Extend feedback INSIDE the existing reveal branches; do not weaken ownership or timing checks.
do $$ declare definition text; begin
  definition:=pg_get_functiondef('private.attempt_payload(uuid)'::regprocedure);
  if position('''explanation'', q.explanation' in definition)=0 then raise exception 'Attempt feedback marker missing'; end if;
  definition:=replace(definition,'''explanation'', q.explanation',
    '''option_explanations'', private.practice_correction(q.question_version_id)->''option_explanations'', ''note_references'', private.practice_correction(q.question_version_id)->''note_references'', ''explanation'', q.explanation');
  execute definition;
  definition:=pg_get_functiondef('public.check_review_answer_v1(uuid,uuid,uuid,uuid)'::regprocedure);
  if position('''explanation'', v_key.explanation' in definition)=0 then raise exception 'Review feedback marker missing'; end if;
  definition:=replace(definition,'''explanation'', v_key.explanation',
    '''option_explanations'', private.practice_correction(p_question_version_id)->''option_explanations'', ''note_references'', private.practice_correction(p_question_version_id)->''note_references'', ''explanation'', v_key.explanation');
  execute definition;
  definition:=pg_get_functiondef('public.get_battle_correction_v1(uuid,integer)'::regprocedure);
  if position('''explanation'',k.explanation' in definition)=0 then raise exception 'Battle feedback marker missing'; end if;
  definition:=replace(definition,'''explanation'',k.explanation',
    '''option_explanations'',private.practice_correction(qv.id)->''option_explanations'', ''note_references'',private.practice_correction(qv.id)->''note_references'', ''correct_option_id'',k.correct_option_id, ''options'',coalesce((select jsonb_agg(jsonb_build_object(''id'',o.id,''body'',o.body) order by ord.n) from unnest(bq.option_order) with ordinality ord(id,n) join public.question_options o on o.id=ord.id and o.question_version_id=qv.id),''[]''::jsonb), ''explanation'',k.explanation');
  execute definition;
end $$;

-- New publications require complete corrections. Existing published versions remain available.
create function private.require_practice_corrections() returns trigger
language plpgsql set search_path='' as $$
declare block jsonb;
begin
  if new.status<>'published' then return new; end if;
  if tg_op='UPDATE' and old.status='published' then return new; end if;
  if tg_table_name='question_versions' then
    if exists(select 1 from public.question_options o where o.question_version_id=new.id
      and not exists(select 1 from private.question_option_explanations e where e.question_version_id=o.question_version_id and e.option_id=o.id)) then
      perform private.raise_error('VALIDATION_FAILED','Explain why every practice option is correct or incorrect before publishing.');
    end if;
  else
    for block in select value from jsonb_array_elements(new.blocks) where value->>'type'='checkpoint' loop
      if exists(select 1 from jsonb_array_elements(block->'options') with ordinality o(value,n)
        where coalesce(length(btrim(block->'option_explanations'->>((o.n-1)::text))),0)=0) then
        perform private.raise_error('VALIDATION_FAILED','Explain every checkpoint option before publishing.');
      end if;
    end loop;
  end if;
  return new;
end $$;
create trigger require_practice_corrections before insert or update of status on public.question_versions
for each row execute function private.require_practice_corrections();
create trigger require_checkpoint_corrections before insert or update of status on public.lesson_versions
for each row execute function private.require_practice_corrections();
revoke all on function private.require_practice_corrections() from public,anon,authenticated;

create view private.practice_correction_coverage as
select v.id question_version_id,v.status,q.course_id,v.prompt,
  count(o.id)::integer option_count,count(e.option_id)::integer explained_count,
  count(o.id)=count(e.option_id) complete
from public.question_versions v join public.questions q on q.id=v.question_id
left join public.question_options o on o.question_version_id=v.id
left join private.question_option_explanations e on e.question_version_id=v.id and e.option_id=o.id
group by v.id,q.course_id;
revoke all on private.practice_correction_coverage from public,anon,authenticated;

commit;
