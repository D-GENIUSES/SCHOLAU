-- Versioned past papers. Private tables are accessed only through checked RPCs.
create table private.past_paper_imports (
 id uuid primary key default gen_random_uuid(), university_id uuid not null references public.universities,
 course_id uuid references public.courses, department_ids uuid[] not null default '{}',
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'), filename text not null, object_key text not null,
 mime_type text not null, bytes integer not null check(bytes between 1 and 52428800),
 status text not null default 'queued' check(status in ('queued','processing','review','failed')),
 attempts integer not null default 0, lease uuid, claimed_at timestamptz, error text,
 paper_ids text[] not null default '{}', created_by uuid not null references auth.users,
 created_at timestamptz not null default now(), unique(university_id,sha256)
);
create table private.past_paper_bank (
 id text primary key, university_id uuid not null references public.universities,
 course_id uuid references public.courses, department_ids uuid[] not null default '{}',
 revision integer not null default 1, published_revision integer, draft jsonb not null,
 deleted_at timestamptz, updated_at timestamptz not null default now(),
 import_id uuid references private.past_paper_imports
);
create table private.past_paper_versions (
 paper_id text not null references private.past_paper_bank, revision integer not null,
 university_id uuid not null references public.universities, course_id uuid not null references public.courses,
 department_ids uuid[] not null, document jsonb not null, published_by uuid references auth.users,
 published_at timestamptz not null default now(), primary key(paper_id,revision)
);
create table private.past_paper_audit (
 id bigint generated always as identity primary key, paper_id text not null references private.past_paper_bank,
 actor_id uuid references auth.users, action text not null, revision integer not null, created_at timestamptz not null default now()
);
create table private.past_paper_sessions (
 user_id uuid not null references auth.users, offering_id uuid not null references public.course_offerings,
 paper_id text not null, revision integer not null, opened_at timestamptz not null default now(),
 primary key(user_id,offering_id,paper_id,revision),
 foreign key(paper_id,revision) references private.past_paper_versions
);
alter table private.past_paper_imports enable row level security;
alter table private.past_paper_bank enable row level security;
alter table private.past_paper_versions enable row level security;
alter table private.past_paper_audit enable row level security;
alter table private.past_paper_sessions enable row level security;
revoke all on private.past_paper_imports,private.past_paper_bank,private.past_paper_versions,private.past_paper_audit,private.past_paper_sessions from public,anon,authenticated;
create index past_paper_bank_course on private.past_paper_bank(university_id,course_id);
create index past_paper_import_queue on private.past_paper_imports(status,created_at);

create function private.past_paper_course_key(code text) returns text language sql immutable set search_path='' as $$
 select case regexp_replace(lower(code),'[^a-z0-9]','','g') when 'gst201' then 'auegst201' when 'aueges100' then 'auegst100' else regexp_replace(lower(code),'[^a-z0-9]','','g') end
$$;

create function private.validate_past_paper(p jsonb, publishing boolean) returns void language plpgsql set search_path='' as $$
declare q jsonb; ids text[]:='{}'; t text;
begin
 if jsonb_typeof(p) is distinct from 'object' or coalesce(length(btrim(p->>'title')),0)=0 or coalesce(p->>'kind','') not in ('past','practice')
 or jsonb_typeof(p->'questions') is distinct from 'array' then raise exception 'Invalid paper document'; end if;
 if jsonb_array_length(p->'questions')>2000 then raise exception 'Too many questions'; end if;
 if coalesce(p->>'year','') !~ '^((19|20)[0-9]{2}(/(19|20)[0-9]{2})?)?$' then raise exception 'Invalid academic year'; end if;
 if length(p->>'year')=9 and right(p->>'year',4)::int<=left(p->>'year',4)::int then raise exception 'Invalid academic session'; end if;
 for q in select value from jsonb_array_elements(p->'questions') loop
  if coalesce(q->>'id','')='' or (q->>'id')=any(ids) or coalesce(length(btrim(q->>'prompt')),0)=0 then raise exception 'Invalid or duplicate question'; end if;
  ids:=array_append(ids,q->>'id'); t:=coalesce(q->>'type','mcq');
  if t not in ('mcq','written','fill_in_gap') then raise exception 'Invalid question type'; end if;
  if q->>'marks' is not null and (q->>'marks')::numeric<0 then raise exception 'Invalid marks'; end if;
  if t='mcq' then
   if jsonb_typeof(q->'options') is distinct from 'array' then raise exception 'Missing options'; end if;
   if jsonb_array_length(q->'options') not between 2 and 12 or exists(select 1 from jsonb_array_elements(q->'options') o where jsonb_typeof(o)<>'string') or (publishing and exists(select 1 from jsonb_array_elements_text(q->'options') o where btrim(o)='')) then raise exception 'Invalid options'; end if;
   if q->>'correct' is not null and ((q->>'correct') !~ '^[0-9]+$' or (q->>'correct')::int not between 0 and jsonb_array_length(q->'options')-1) then raise exception 'Invalid answer'; end if;
  end if;
  if t='fill_in_gap' and coalesce((q->>'verified')::boolean,false) then
   if jsonb_typeof(q->'acceptedAnswers') is distinct from 'array' then raise exception 'Missing verified answers'; end if;
   if jsonb_array_length(q->'acceptedAnswers')=0 or exists(select 1 from jsonb_array_elements_text(q->'acceptedAnswers') a where btrim(a)='') then raise exception 'Missing verified answers'; end if;
  end if;
  if q ? 'sourceImage' and coalesce(q->'sourceImage'->>'src','') !~ '^/[^/]' then raise exception 'Invalid image path'; end if;
  if publishing and coalesce(btrim(q->>'reviewNote'),'')<>'' then raise exception 'Resolve question review notes'; end if;
 end loop;
 if p->>'durationMinutes' is not null and ((p->>'durationMinutes') !~ '^[0-9]+$' or (p->>'durationMinutes')::int<1) then raise exception 'Invalid duration'; end if;
 if publishing then
  if jsonb_array_length(p->'questions')=0 or coalesce((p->>'classificationConfirmed')::boolean,false)=false then raise exception 'Confirm classification and add questions'; end if;
  if p->>'kind'='past' and coalesce(p->>'year','')='' and not coalesce((p->>'yearUnknownConfirmed')::boolean,false) then raise exception 'Confirm the unknown year'; end if;
  if jsonb_array_length(coalesce(p->'reviewIssues','[]'))>0 then raise exception 'Resolve extraction issues'; end if;
 end if;
end $$;

create function public.admin_past_paper_bank_v1() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.require_admin();
 return jsonb_build_object(
 'universities',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,name from public.universities where active order by name)t),
 'faculties',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,name,university_id from public.faculties where active order by name)t),
 'departments',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,name,university_id,faculty_id from public.departments where active order by name)t),
 'courses',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,code,title from public.courses where active order by code)t),
 'offerings',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select distinct course_id,department_id,university_id,level_id,semester_id from public.course_offerings)t),
 'levels',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,label from public.levels)t),
 'semesters',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,label as name from public.semesters)t),
 'papers',(select coalesce(jsonb_agg(to_jsonb(p) order by updated_at desc),'[]') from private.past_paper_bank p),
 'imports',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select id,filename,status,attempts,error,created_at,paper_ids from private.past_paper_imports order by created_at desc limit 100)t));
end $$;

create function public.admin_mutate_past_paper_v1(p_action text,p_id text,p_revision integer,p_university_id uuid,p_course_id uuid,p_department_ids uuid[],p_document jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); row private.past_paper_bank; c public.courses;
begin
 if p_action not in ('save','publish','withdraw','delete','restore') then raise exception 'Invalid action'; end if;
 perform pg_advisory_xact_lock(hashtextextended('past-paper:'||p_id,0));
 select * into row from private.past_paper_bank where id=p_id for update;
 if row.id is null then
  if p_action<>'save' or p_revision<>0 then perform private.raise_error('NOT_FOUND','Paper not found.'); end if;
 else
  if row.revision<>p_revision then perform private.raise_error('STALE_REVISION','This exam changed. Reload before editing.'); end if;
  if row.deleted_at is not null and p_action<>'restore' then raise exception 'Restore this exam before editing'; end if;
 end if;
 if p_action in ('save','publish') then
  perform private.validate_past_paper(p_document,p_action='publish');
  if p_course_id is not null then
   select * into c from public.courses where id=p_course_id and active;
   if c.id is null or not exists(select 1 from public.course_offerings where course_id=p_course_id and university_id=p_university_id) then raise exception 'Course does not belong to this university'; end if;
  elsif p_action='publish' then raise exception 'Choose a course before publishing'; end if;
  if exists(select 1 from unnest(p_department_ids) d where not exists(select 1 from public.course_offerings o where o.department_id=d and o.course_id=p_course_id and o.university_id=p_university_id)) then raise exception 'Invalid department for course'; end if;
  p_document:=p_document||jsonb_build_object('id',p_id,'courseCode',coalesce(c.code,''),'courseLabel',coalesce(c.title,''));
  if row.id is null then
   insert into private.past_paper_bank(id,university_id,course_id,department_ids,draft) values(p_id,p_university_id,p_course_id,coalesce(p_department_ids,'{}'),p_document) returning * into row;
  else
   update private.past_paper_bank set university_id=p_university_id,course_id=p_course_id,department_ids=coalesce(p_department_ids,'{}'),draft=p_document,revision=revision+1,updated_at=now() where id=p_id returning * into row;
  end if;
  if p_action='publish' then
   insert into private.past_paper_versions(paper_id,revision,university_id,course_id,department_ids,document,published_by)
   values(row.id,row.revision,row.university_id,row.course_id,row.department_ids,row.draft||jsonb_build_object('revision',row.revision),actor);
   update private.past_paper_bank set published_revision=row.revision where id=p_id returning * into row;
  end if;
 else
  update private.past_paper_bank set revision=revision+1,updated_at=now(),
   deleted_at=case when p_action='delete' then now() when p_action='restore' then null else deleted_at end,
   published_revision=case when p_action in ('delete','withdraw','restore') then null else published_revision end
  where id=p_id returning * into row;
 end if;
 insert into private.past_paper_audit(paper_id,actor_id,action,revision) values(p_id,actor,p_action,row.revision);
 return to_jsonb(row);
end $$;

create function public.list_past_papers_v1(p_offering_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.course_offerings;
begin
 o:=private.require_offering_enrollment(private.require_user(),p_offering_id);
 return (select coalesce(jsonb_agg((v.document-'questions')||jsonb_build_object('questionCount',jsonb_array_length(v.document->'questions')) order by v.document->>'year' desc),'[]')
 from private.past_paper_bank b join private.past_paper_versions v on v.paper_id=b.id and v.revision=b.published_revision
 where b.deleted_at is null and v.course_id=o.course_id and v.university_id=o.university_id and (cardinality(v.department_ids)=0 or o.department_id=any(v.department_ids)));
end $$;

create function public.open_past_paper_v1(p_offering_id uuid,p_paper_id text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=private.require_user(); o public.course_offerings; v private.past_paper_versions;
begin
 o:=private.require_offering_enrollment(u,p_offering_id);
 select pv.* into v from private.past_paper_bank b join private.past_paper_versions pv on pv.paper_id=b.id and pv.revision=b.published_revision
 where b.id=p_paper_id and b.deleted_at is null and pv.course_id=o.course_id and pv.university_id=o.university_id and (cardinality(pv.department_ids)=0 or o.department_id=any(pv.department_ids));
 if v.paper_id is null then perform private.raise_error('NOT_FOUND','This paper is unavailable for this course.'); end if;
 insert into private.past_paper_sessions(user_id,offering_id,paper_id,revision) values(u,p_offering_id,p_paper_id,v.revision) on conflict do nothing;
 return v.document;
end $$;

create function public.record_past_paper_activity_v2(p_completion_id uuid,p_offering_id uuid,p_paper_id text,p_revision integer,p_answered integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=private.require_user();
begin
 perform private.require_offering_enrollment(u,p_offering_id);
 if p_completion_id is null or not exists(select 1 from private.past_paper_sessions s join private.past_paper_versions v on (v.paper_id,v.revision)=(s.paper_id,s.revision)
 where s.user_id=u and s.offering_id=p_offering_id and s.paper_id=p_paper_id and s.revision=p_revision and p_answered between 1 and jsonb_array_length(v.document->'questions')) then
 perform private.raise_error('VALIDATION_FAILED','Open an available paper and answer at least one question.'); end if;
 insert into public.activity_events(user_id,kind,source_id,local_date) values(u,'past_paper_completed',p_completion_id,private.lagos_date()) on conflict do nothing;
 return jsonb_build_object('streak',private.streak(u));
end $$;

create function public.admin_past_paper_history_v1(p_id text) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.require_admin(); return (select coalesce(jsonb_agg(to_jsonb(a) order by created_at desc),'[]') from private.past_paper_audit a where paper_id=p_id); end $$;

revoke all on function private.past_paper_course_key(text),private.validate_past_paper(jsonb,boolean) from public,anon,authenticated;
revoke all on function public.admin_past_paper_bank_v1(),public.admin_mutate_past_paper_v1(text,text,integer,uuid,uuid,uuid[],jsonb),public.list_past_papers_v1(uuid),public.open_past_paper_v1(uuid,text),public.record_past_paper_activity_v2(uuid,uuid,text,integer,integer),public.admin_past_paper_history_v1(text) from public,anon;
grant execute on function public.admin_past_paper_bank_v1(),public.admin_mutate_past_paper_v1(text,text,integer,uuid,uuid,uuid[],jsonb),public.list_past_papers_v1(uuid),public.open_past_paper_v1(uuid,text),public.record_past_paper_activity_v2(uuid,uuid,text,integer,integer),public.admin_past_paper_history_v1(text) to authenticated;
