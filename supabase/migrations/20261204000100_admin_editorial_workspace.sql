-- Additive rollout. Publication enforcement is enabled after the matching UI is live.
create table private.editorial_settings (id boolean primary key default true check(id), enforce_review boolean not null default false);
insert into private.editorial_settings values(true,false);
create table private.editorial_reviews (
 entity_type text not null check(entity_type in ('lesson_version','question_version','assessment_version')),
 entity_id uuid not null, assignee_id uuid references public.profiles(id) on delete set null,
 state text not null default 'not_reviewed' check(state in ('not_reviewed','changes_requested','approved')),
 approved_revision bigint, reviewed_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(), primary key(entity_type,entity_id)
);
create table private.editorial_notes (
 id uuid primary key default gen_random_uuid(), entity_type text not null, entity_id uuid not null,
 author_id uuid references public.profiles(id) on delete set null, body text not null check(length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now(), foreign key(entity_type,entity_id) references private.editorial_reviews(entity_type,entity_id)
);
create table private.admin_saved_views (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(btrim(name)) between 1 and 80), filters jsonb not null check(jsonb_typeof(filters)='object'),
 unique(owner_id,name)
);
create table private.editorial_requests (
 owner_id uuid not null references public.profiles(id) on delete cascade, request_key uuid not null,
 fingerprint text not null, result jsonb not null, primary key(owner_id,request_key)
);
alter table public.lesson_versions add column editorial_revision bigint not null default 1;
alter table public.question_versions add column editorial_revision bigint not null default 1;
alter table public.assessment_versions add column editorial_revision bigint not null default 1;

create function private.editorial_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (to_jsonb(new)-array['editorial_revision','status','reviewed_by','published_at','retired_at','retired_by','retired_reason'])
    is distinct from (to_jsonb(old)-array['editorial_revision','status','reviewed_by','published_at','retired_at','retired_by','retired_reason']) then
   new.editorial_revision:=old.editorial_revision+1;
 end if;
 return new;
end $$;
create trigger editorial_revision before update on public.lesson_versions for each row execute function private.editorial_revision();
create trigger editorial_revision before update on public.question_versions for each row execute function private.editorial_revision();
create trigger editorial_revision before update on public.assessment_versions for each row execute function private.editorial_revision();
create function private.editorial_child_revision() returns trigger language plpgsql security definer set search_path='' as $$
declare v_old uuid; v_new uuid; v_table text;
begin
 v_table:=case when tg_table_name='assessment_questions' then 'assessment_versions' else 'question_versions' end;
 if tg_op<>'INSERT' then v_old:=(to_jsonb(old)->>case when v_table='assessment_versions' then 'assessment_version_id' else 'question_version_id' end)::uuid; end if;
 if tg_op<>'DELETE' then v_new:=(to_jsonb(new)->>case when v_table='assessment_versions' then 'assessment_version_id' else 'question_version_id' end)::uuid; end if;
 -- Updating the parent takes the same row lock used by editing/review/publication.
 execute format('update public.%I set editorial_revision=editorial_revision+1 where id=$1 or id=$2',v_table) using v_old,v_new;
 return null;
end $$;
create trigger editorial_child_revision after insert or update or delete on public.question_options for each row execute function private.editorial_child_revision();
create trigger editorial_child_revision after insert or update or delete on private.question_answer_keys for each row execute function private.editorial_child_revision();
create trigger editorial_child_revision after insert or update or delete on public.assessment_questions for each row execute function private.editorial_child_revision();

create view private.editorial_items as
 select 'lesson_version'::text entity_type,v.id,v.lesson_id logical_id,l.course_id,v.title,v.status,v.version,v.created_at,v.editorial_revision revision from public.lesson_versions v join public.lessons l on l.id=v.lesson_id
 union all select 'question_version',v.id,v.question_id,q.course_id,v.prompt,v.status,v.version,v.created_at,v.editorial_revision from public.question_versions v join public.questions q on q.id=v.question_id
 union all select 'assessment_version',v.id,v.assessment_id,a.course_id,a.title,v.status,v.version,v.created_at,v.editorial_revision from public.assessment_versions v join public.assessments a on a.id=v.assessment_id;
create index editorial_assignee on private.editorial_reviews(assignee_id,state);
create index editorial_notes_item on private.editorial_notes(entity_type,entity_id,created_at);

create function private.editorial_lock(p_type text,p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 case p_type
 when 'lesson_version' then perform 1 from public.lesson_versions where id=p_id for update;
 when 'question_version' then perform 1 from public.question_versions where id=p_id for update;
 when 'assessment_version' then perform 1 from public.assessment_versions where id=p_id for update;
 else perform private.raise_error('VALIDATION_FAILED','Unsupported content type.'); end case;
 if not found then perform private.raise_error('NOT_FOUND','Content version not found.'); end if;
end $$;
create function public.admin_editorial_list_v1(p_filters jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); result jsonb;
begin
 with filtered as (
 select i.*,c.code course_code,c.title course_title,r.assignee_id,p.display_name assignee,
 case when r.state='approved' and r.approved_revision is distinct from i.revision then 'not_reviewed' else coalesce(r.state,'not_reviewed') end review_state
 from private.editorial_items i join public.courses c on c.id=i.course_id
 left join private.editorial_reviews r on r.entity_type=i.entity_type and r.entity_id=i.id
 left join public.profiles p on p.id=r.assignee_id
 where (coalesce(p_filters->>'type','')='' or i.entity_type=p_filters->>'type')
 and (coalesce(p_filters->>'course','')='' or i.course_id=(p_filters->>'course')::uuid)
 and (coalesce(p_filters->>'usage','')='' or exists(select 1 from public.question_versions qv join public.questions q on q.id=qv.question_id where i.entity_type='question_version' and qv.id=i.id and q.pool='learning' and p_filters->>'usage'=any(qv.usage)))
 and (coalesce(p_filters->>'status','') in ('','all') or i.status=p_filters->>'status')
 and (coalesce(p_filters->>'q','')='' or i.title ilike '%'||(p_filters->>'q')||'%' or c.code ilike '%'||(p_filters->>'q')||'%')
 and (coalesce(p_filters->>'assignee','')='' or (p_filters->>'assignee'='unassigned' and r.assignee_id is null)
 or (p_filters->>'assignee'='me' and r.assignee_id=actor) or r.assignee_id::text=p_filters->>'assignee')
 ), matches as (select * from filtered where coalesce(p_filters->>'review','')='' or review_state=p_filters->>'review'),
 page as (select * from matches order by created_at desc,id desc limit least(50,greatest(1,coalesce((p_filters->>'limit')::int,25))) offset greatest(0,coalesce((p_filters->>'page')::int,0))*least(50,greatest(1,coalesce((p_filters->>'limit')::int,25))))
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]'::jsonb),'total',(select count(*) from matches)) into result;
 return private.envelope(result);
end $$;
create function public.admin_editorial_context_v1() returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin();
begin
 return private.envelope(jsonb_build_object(
 'courses',coalesce((select jsonb_agg(x order by x.code) from (
 select c.id,c.code,c.title,count(i.id) filter(where i.status='draft') drafts,count(i.id) filter(where i.status='published') published,
 count(i.id) filter(where i.status='draft' and r.state='approved' and r.approved_revision=i.revision) approved,
 count(i.id) filter(where i.status='draft' and r.state='changes_requested') changes_requested
 from public.courses c left join private.editorial_items i on i.course_id=c.id left join private.editorial_reviews r on r.entity_type=i.entity_type and r.entity_id=i.id group by c.id) x),'[]'::jsonb),
 'reviewers',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name) order by p.display_name) from public.profiles p where p.deactivated_at is null and private.user_is_admin(p.id)),'[]'::jsonb),
 'views',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'filters',v.filters) order by v.name) from private.admin_saved_views v where v.owner_id=actor),'[]'::jsonb),
 'counts',jsonb_build_object(
 'assigned',(select count(*) from private.editorial_items i join private.editorial_reviews r on r.entity_type=i.entity_type and r.entity_id=i.id where i.status='draft' and r.assignee_id=actor),
 'unassigned',(select count(*) from private.editorial_items i left join private.editorial_reviews r on r.entity_type=i.entity_type and r.entity_id=i.id where i.status='draft' and r.assignee_id is null),
 'changes_requested',(select count(*) from private.editorial_items i join private.editorial_reviews r on r.entity_type=i.entity_type and r.entity_id=i.id where i.status='draft' and r.state='changes_requested'),
 'drafts',(select count(*) from private.editorial_items where status='draft'),
 'published',(select count(*) from private.editorial_items where status='published'),
 'users',(select count(*) from auth.users),
 'reports',(select count(*) from public.content_reports where state='open'),
 'lecturers',(select count(*) from public.lecturer_applications where status='pending'))));
end $$;
create function public.admin_editorial_item_v1(p_type text,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); doc jsonb; item record;
begin
 select * into item from private.editorial_items where entity_type=p_type and id=p_id;
 if not found then perform private.raise_error('NOT_FOUND'); end if;
 case p_type
 when 'lesson_version' then select to_jsonb(v) into doc from public.lesson_versions v where id=p_id;
 when 'question_version' then select to_jsonb(v)||jsonb_build_object('options',coalesce((select jsonb_agg(to_jsonb(o) order by o.position) from public.question_options o where o.question_version_id=v.id),'[]'::jsonb),'answer',(select to_jsonb(k) from private.question_answer_keys k where k.question_version_id=v.id)) into doc from public.question_versions v where id=p_id;
 when 'assessment_version' then select to_jsonb(v)||jsonb_build_object('question_ids',coalesce((select jsonb_agg(q.question_version_id order by q.position) from public.assessment_questions q where q.assessment_version_id=v.id),'[]'::jsonb),'kind',a.kind) into doc from public.assessment_versions v join public.assessments a on a.id=v.assessment_id where v.id=p_id;
 end case;
 return private.envelope(jsonb_build_object('item',to_jsonb(item),'document',doc,
 'review',coalesce((select to_jsonb(r)||jsonb_build_object('state',case when r.state='approved' and r.approved_revision is distinct from item.revision then 'not_reviewed' else r.state end) from private.editorial_reviews r where r.entity_type=p_type and r.entity_id=p_id),'{"state":"not_reviewed","assignee_id":null}'::jsonb),
 'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'body',n.body,'author',coalesce(p.display_name,'Former admin'),'created_at',n.created_at) order by n.created_at desc,n.id) from private.editorial_notes n left join public.profiles p on p.id=n.author_id where n.entity_type=p_type and n.entity_id=p_id),'[]'::jsonb)));
end $$;

create function public.admin_editorial_mutate_v1(p_type text,p_id uuid,p_revision bigint,p_action text,p_data jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); item record; result jsonb; old_result private.editorial_requests;
 signature text:=md5(jsonb_build_array(p_type,p_id,p_revision,p_action,p_data)::text); doc jsonb; new_id uuid:=gen_random_uuid(); opt jsonb; option_id uuid; correct_id uuid; pos int:=0; parent uuid; next_version int; errors text[];
begin
 perform private.require_request_key(p_request_key);
 perform pg_advisory_xact_lock(hashtextextended(actor::text||p_request_key::text,0));
 select * into old_result from private.editorial_requests where owner_id=actor and request_key=p_request_key;
 if found then
  if old_result.fingerprint<>signature then perform private.raise_error('VALIDATION_FAILED','Request key belongs to a different change.'); end if;
  return old_result.result;
 end if;
 select logical_id into parent from private.editorial_items where entity_type=p_type and id=p_id;
 if parent is not null then perform pg_advisory_xact_lock(hashtextextended(p_type||parent::text,0)); end if;
 perform private.editorial_lock(p_type,p_id);
 select * into item from private.editorial_items where entity_type=p_type and id=p_id;
 if p_revision is null or item.revision<>p_revision then perform private.raise_error('STALE_REVISION','This version changed. Reload it before continuing.'); end if;
 insert into private.editorial_reviews(entity_type,entity_id) values(p_type,p_id) on conflict do nothing;
 if p_action in ('save','approve','changes_requested','publish') and item.status<>'draft' then perform private.raise_error('INVALID_STATE','Only drafts can be edited, reviewed or published.'); end if;
 if p_action='save' then
  if p_type='lesson_version' then
   errors:=private.validate_lesson_blocks(p_data->'blocks');
   if p_data->'blocks' is null or cardinality(errors)>0 then perform private.raise_error('VALIDATION_FAILED','Lesson blocks are invalid.',jsonb_build_object('blocks',errors)); end if;
   errors:=private.validate_lesson_flashcards(coalesce(p_data->'flashcards','[]'::jsonb));
   if cardinality(errors)>0 then perform private.raise_error('VALIDATION_FAILED','Flashcards are invalid.',jsonb_build_object('flashcards',errors)); end if;
   update public.lesson_versions set title=btrim(p_data->>'title'),objective=btrim(p_data->>'objective'),estimated_minutes=(p_data->>'estimated_minutes')::int,blocks=p_data->'blocks',flashcards=coalesce(p_data->'flashcards','[]'::jsonb),source_reference=btrim(p_data->>'source_reference') where id=p_id;
  elsif p_type='question_version' then
   update public.question_versions set prompt=btrim(p_data->>'prompt'),difficulty=p_data->>'difficulty',usage=array(select jsonb_array_elements_text(p_data->'usage')),source_reference=btrim(p_data->>'source_reference') where id=p_id;
   -- Preserve the answer format, timing and source marks. Replace only the editable answer content.
   delete from private.question_answer_keys where question_version_id=p_id;
   delete from public.question_options where question_version_id=p_id;
   for opt in select * from jsonb_array_elements(coalesce(p_data->'options','[]'::jsonb)) loop
    pos:=pos+1;option_id:=gen_random_uuid();
    insert into public.question_options(id,question_version_id,label,body,position,steps) values(option_id,p_id,chr(64+pos),opt->>'body',pos,array(select jsonb_array_elements_text(coalesce(opt->'steps','[]'::jsonb))));
    if pos=(p_data->>'correct_position')::int then correct_id:=option_id; end if;
   end loop;
   if (select answer_format from public.question_versions where id=p_id)<>'fill_in_gap' and (pos<2 or correct_id is null) then perform private.raise_error('VALIDATION_FAILED','Choose a correct answer and provide at least two options.'); end if;
   insert into private.question_answer_keys(question_version_id,correct_option_id,explanation,gap_answers) values(p_id,correct_id,p_data->>'explanation',p_data->'gap_answers');
  else
   if jsonb_typeof(p_data->'question_ids') is distinct from 'array' then perform private.raise_error('VALIDATION_FAILED','Select assessment questions.'); end if;
   if exists(select 1 from jsonb_array_elements_text(p_data->'question_ids') q(id) left join public.question_versions v on v.id=q.id::uuid left join public.questions b on b.id=v.question_id where v.id is null or v.status<>'published' or b.course_id<>item.course_id or b.pool<>'learning' or not ((select a.kind from public.assessments a where a.id=item.logical_id)=any(v.usage))) then perform private.raise_error('VALIDATION_FAILED','Assessment questions must be published, from this course, and support this assessment kind.'); end if;
   if coalesce((p_data->>'question_count')::int,0)<1 or (p_data->>'question_count')::int>jsonb_array_length(p_data->'question_ids') then perform private.raise_error('VALIDATION_FAILED','Question count must fit the selected question set.'); end if;
   if (select kind from public.assessments where id=item.logical_id)='mock' and nullif(p_data->>'duration_seconds','') is null then perform private.raise_error('VALIDATION_FAILED','Mock exams require a duration.'); end if;
   update public.assessment_versions set question_count=(p_data->>'question_count')::int,duration_seconds=nullif(p_data->>'duration_seconds','')::int where id=p_id;
   delete from public.assessment_questions where assessment_version_id=p_id;
   insert into public.assessment_questions(assessment_version_id,question_version_id,position) select p_id,q.id::uuid,q.pos from jsonb_array_elements_text(p_data->'question_ids') with ordinality q(id,pos);
  end if;
  update private.editorial_reviews set state='not_reviewed',approved_revision=null,reviewed_by=null,updated_at=now() where entity_type=p_type and entity_id=p_id;
 elsif p_action='assign' then
  if nullif(p_data->>'assignee_id','') is not null and not exists(select 1 from public.profiles p where p.id=(p_data->>'assignee_id')::uuid and p.deactivated_at is null and private.user_is_admin(p.id)) then perform private.raise_error('VALIDATION_FAILED','Choose an active administrator.'); end if;
  update private.editorial_reviews set assignee_id=nullif(p_data->>'assignee_id','')::uuid,updated_at=now() where entity_type=p_type and entity_id=p_id;
 elsif p_action in ('approve','changes_requested','note') then
  if p_action in ('changes_requested','note') and coalesce(length(btrim(p_data->>'note')),0)=0 then perform private.raise_error('VALIDATION_FAILED','Add a review note.'); end if;
  if p_action<>'note' then update private.editorial_reviews set state=case when p_action='approve' then 'approved' else 'changes_requested' end,approved_revision=case when p_action='approve' then item.revision else null end,reviewed_by=actor,updated_at=now() where entity_type=p_type and entity_id=p_id; end if;
  if coalesce(length(btrim(p_data->>'note')),0)>0 then insert into private.editorial_notes(entity_type,entity_id,author_id,body) values(p_type,p_id,actor,btrim(p_data->>'note')); end if;
 elsif p_action='publish' then
  if not exists(select 1 from private.editorial_reviews r where r.entity_type=p_type and r.entity_id=p_id and r.state='approved' and r.approved_revision=item.revision) then perform private.raise_error('INVALID_STATE','Approve the current revision before publishing.'); end if;
  perform public.admin_publish_v1(p_type,p_id,p_request_key);
 elsif p_action='clone' then
  if item.status='draft' then perform private.raise_error('INVALID_STATE','Edit the existing draft.'); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_type||item.logical_id::text,0));
  if exists(select 1 from private.editorial_items where entity_type=p_type and logical_id=item.logical_id and status='draft') then perform private.raise_error('INVALID_STATE','A draft already exists. Open it in the review queue.'); end if;
  select max(version)+1 into next_version from private.editorial_items where entity_type=p_type and logical_id=item.logical_id;
  doc:=(public.admin_editorial_item_v1(p_type,p_id)->'document')||jsonb_build_object('id',new_id,'version',next_version,'status','draft','editorial_revision',1,'reviewed_by',null,'published_at',null,'retired_at',null,'retired_by',null,'retired_reason',null,'created_at',now());
  if p_type='lesson_version' then insert into public.lesson_versions select (jsonb_populate_record(null::public.lesson_versions,doc)).*;
  elsif p_type='question_version' then
   insert into public.question_versions select (jsonb_populate_record(null::public.question_versions,doc)).*;
   for opt in select * from jsonb_array_elements(doc->'options') loop
    option_id:=gen_random_uuid();insert into public.question_options select (jsonb_populate_record(null::public.question_options,opt||jsonb_build_object('id',option_id,'question_version_id',new_id))).*;
    if opt->>'id'=doc->'answer'->>'correct_option_id' then correct_id:=option_id; end if;
   end loop;
   if doc->'answer' is not null and doc->'answer'<>'null'::jsonb then insert into private.question_answer_keys select (jsonb_populate_record(null::private.question_answer_keys,(doc->'answer')||jsonb_build_object('question_version_id',new_id,'correct_option_id',correct_id))).*; end if;
  else
   insert into public.assessment_versions select (jsonb_populate_record(null::public.assessment_versions,doc)).*;
   insert into public.assessment_questions select new_id,question_version_id,position from public.assessment_questions where assessment_version_id=p_id;
  end if;
  p_id:=new_id;
 else perform private.raise_error('VALIDATION_FAILED','Unsupported editorial action.'); end if;
 perform private.audit(actor,'editorial_'||p_action,p_type,p_id,p_request_key,null,jsonb_build_object('revision',p_revision));
 result:=public.admin_editorial_item_v1(p_type,p_id);
 insert into private.editorial_requests values(actor,p_request_key,signature,result);
 return result;
end $$;

create function public.admin_editorial_bulk_publish_v1(p_type text,p_items jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); item jsonb; results jsonb:='[]'; entry jsonb; key uuid; error_detail text; fingerprint text:=md5(jsonb_build_array(p_type,p_items)::text); old_result private.editorial_requests; result jsonb;
begin
 perform private.require_request_key(p_request_key);
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then perform private.raise_error('VALIDATION_FAILED','Select 1 to 50 drafts.'); end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||p_request_key::text,0));
 select * into old_result from private.editorial_requests where owner_id=actor and request_key=p_request_key;
 if found then if old_result.fingerprint<>fingerprint then perform private.raise_error('VALIDATION_FAILED','Request key belongs to another batch.'); end if; return old_result.result; end if;
 for item in select e.value from jsonb_array_elements(p_items) e(value) left join private.editorial_items i on i.entity_type=p_type and i.id::text=e.value->>'id' order by i.logical_id,e.value->>'id' loop
  begin
   key:=gen_random_uuid();perform public.admin_editorial_mutate_v1(p_type,(item->>'id')::uuid,(item->>'revision')::bigint,'publish','{}',key);
   entry:=jsonb_build_object('id',item->>'id','success',true);
  exception when others then get stacked diagnostics error_detail=pg_exception_detail; entry:=jsonb_build_object('id',item->>'id','success',false,'message',case when sqlstate like 'PT%' then coalesce(nullif(error_detail,'')::jsonb->>'message',sqlerrm) else 'Validation failed. Open this draft and check its content before retrying.' end); end;
  results:=results||jsonb_build_array(entry);
 end loop;
 result:=private.envelope(jsonb_build_object('items',results));insert into private.editorial_requests values(actor,p_request_key,fingerprint,result);return result;
end $$;
create function public.admin_saved_view_v1(p_id uuid,p_name text,p_filters jsonb,p_delete boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); view_id uuid;
begin
 if p_delete then delete from private.admin_saved_views where id=p_id and owner_id=actor returning id into view_id;
 elsif p_id is not null then update private.admin_saved_views set name=btrim(p_name),filters=p_filters where id=p_id and owner_id=actor returning id into view_id;
 else insert into private.admin_saved_views(owner_id,name,filters) values(actor,btrim(p_name),p_filters) returning id into view_id; end if;
 if view_id is null then perform private.raise_error('NOT_FOUND'); end if;
 perform private.audit(actor,case when p_delete then 'delete_saved_view' else 'save_view' end,'saved_view',view_id,null);
 return private.envelope(jsonb_build_object('id',view_id));
end $$;
create function private.editorial_publish_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare kind text:=case tg_table_name when 'lesson_versions' then 'lesson_version' when 'question_versions' then 'question_version' else 'assessment_version' end;
begin
 if new.status='published' and (tg_op='INSERT' or old.status<>'published') and (select enforce_review from private.editorial_settings where id) then
  if tg_op='INSERT' or not exists(select 1 from private.editorial_reviews r where r.entity_type=kind and r.entity_id=new.id and r.state='approved' and r.approved_revision=old.editorial_revision) then perform private.raise_error('INVALID_STATE','Approve the current revision in the admin review queue before publishing.'); end if;
 end if;return new;
end $$;
create trigger zz_editorial_publish_guard before insert or update on public.lesson_versions for each row execute function private.editorial_publish_guard();
create trigger zz_editorial_publish_guard before insert or update on public.question_versions for each row execute function private.editorial_publish_guard();
create trigger zz_editorial_publish_guard before insert or update on public.assessment_versions for each row execute function private.editorial_publish_guard();
-- Private objects have no grants. Only authenticated admin-checked RPCs are exposed.
revoke all on function public.admin_editorial_list_v1(jsonb),public.admin_editorial_context_v1(),public.admin_editorial_item_v1(text,uuid),public.admin_editorial_mutate_v1(text,uuid,bigint,text,jsonb,uuid),public.admin_editorial_bulk_publish_v1(text,jsonb,uuid),public.admin_saved_view_v1(uuid,text,jsonb,boolean) from public,anon;
grant execute on function public.admin_editorial_list_v1(jsonb),public.admin_editorial_context_v1(),public.admin_editorial_item_v1(text,uuid),public.admin_editorial_mutate_v1(text,uuid,bigint,text,jsonb,uuid),public.admin_editorial_bulk_publish_v1(text,jsonb,uuid),public.admin_saved_view_v1(uuid,text,jsonb,boolean) to authenticated;

revoke all on function private.editorial_revision(),private.editorial_child_revision(),private.editorial_lock(text,uuid),private.editorial_publish_guard() from public,anon,authenticated;

create function public.admin_editorial_readiness_v1(p_course_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_admin(); offering uuid; result jsonb;
begin
 select id into offering from public.course_offerings where course_id=p_course_id and status='published' order by id limit 1;
 if offering is null then return private.envelope(jsonb_build_object('items','[]'::jsonb)); end if;
 result:=public.get_course_publish_readiness_v1(offering);
 return result||jsonb_build_object('offering_id',offering);
end $$;
revoke all on function public.admin_editorial_readiness_v1(uuid) from public,anon;
grant execute on function public.admin_editorial_readiness_v1(uuid) to authenticated;
