create function public.admin_create_past_import_v1(p_university_id uuid,p_course_id uuid,p_department_ids uuid[],p_sha256 text,p_filename text,p_mime_type text,p_bytes integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=private.require_admin(); j private.past_paper_imports;
begin
 if p_mime_type not in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png') then raise exception 'Unsupported file'; end if;
 if p_course_id is not null and not exists(select 1 from public.course_offerings where course_id=p_course_id and university_id=p_university_id) then raise exception 'Invalid course'; end if;
 if exists(select 1 from unnest(p_department_ids) d where not exists(select 1 from public.course_offerings where course_id=p_course_id and university_id=p_university_id and department_id=d)) then raise exception 'Invalid departments'; end if;
 insert into private.past_paper_imports(university_id,course_id,department_ids,sha256,filename,object_key,mime_type,bytes,created_by)
 values(p_university_id,p_course_id,coalesce(p_department_ids,'{}'),p_sha256,p_filename,'past-papers/'||p_sha256,p_mime_type,p_bytes,u)
 on conflict(university_id,sha256) do nothing;
 select * into j from private.past_paper_imports where university_id=p_university_id and sha256=p_sha256;
 return to_jsonb(j);
end $$;
create function public.admin_past_import_source_v1(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.require_admin(); return (select to_jsonb(j) from private.past_paper_imports j where id=p_id); end $$;
create function public.admin_retry_past_import_v1(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.require_admin();
 update private.past_paper_imports set status='queued',attempts=0,error=null,lease=null where id=p_id and status='failed';
 if not found then raise exception 'Only failed imports can be retried'; end if;
end $$;

create function public.claim_past_import_v1() returns jsonb language plpgsql security definer set search_path='' as $$
declare j private.past_paper_imports;
begin
 update private.past_paper_imports set status='failed',error='Processing timed out. Retry this import.',lease=null where status='processing' and claimed_at<now()-interval '12 minutes' and attempts>=3;
 select * into j from private.past_paper_imports where status='queued' or (status='processing' and claimed_at<now()-interval '12 minutes' and attempts<3) order by created_at for update skip locked limit 1;
 if j.id is null then return null; end if;
 update private.past_paper_imports set status='processing',attempts=attempts+1,claimed_at=now(),lease=gen_random_uuid(),error=null where id=j.id returning * into j;
 return to_jsonb(j);
end $$;

create function public.finish_past_import_v1(p_id uuid,p_lease uuid,p_papers jsonb,p_error text default null) returns void
language plpgsql security definer set search_path='' as $$
declare j private.past_paper_imports; p jsonb; c uuid; matches integer; pid text; n integer:=0; ids text[]:='{}'; issues jsonb; deps uuid[];
begin
 select * into j from private.past_paper_imports where id=p_id and lease=p_lease and status='processing' for update;
 if j.id is null then raise exception 'Expired import lease'; end if;
 if p_error is not null then
  update private.past_paper_imports set status=case when attempts<3 then 'queued' else 'failed' end,error=left(p_error,1000),lease=null where id=p_id; return;
 end if;
 if jsonb_typeof(p_papers) is distinct from 'array' or jsonb_array_length(p_papers)=0 then raise exception 'No exams extracted'; end if;
 for p in select value from jsonb_array_elements(p_papers) loop
  n:=n+1; pid:='import-'||j.id::text||'-'||n; c:=null; deps:='{}'; issues:=coalesce(p->'reviewIssues','[]');
  select count(*),min(c0.id::text)::uuid into matches,c from public.courses c0 where private.past_paper_course_key(c0.code)=private.past_paper_course_key(p->>'courseCode')
   and exists(select 1 from public.course_offerings o where o.course_id=c0.id and o.university_id=j.university_id);
  if matches<>1 then c:=null; end if;
  if c is null then c:=j.course_id; issues:=issues||jsonb_build_array('Confirm the course: no unambiguous catalogue match was extracted.'); end if;
  if j.course_id is not null and c is distinct from j.course_id then issues:=issues||jsonb_build_array('The detected course differs from the import destination. Confirm the classification.'); end if;
  if c=j.course_id then deps:=j.department_ids; end if;
  if exists(select 1 from private.past_paper_bank b where b.university_id=j.university_id and b.course_id=c and b.draft->>'year'=p->>'year' and b.deleted_at is null) then
   issues:=issues||jsonb_build_array('Another paper exists for this course and year. Check for duplicates before publishing.'); end if;
  p:=p||jsonb_build_object('id',pid,'classificationConfirmed',false,'reviewIssues',issues);
  perform private.validate_past_paper(p,false);
  insert into private.past_paper_bank(id,university_id,course_id,department_ids,draft,import_id) values(pid,j.university_id,c,deps,p,j.id);
  insert into private.past_paper_audit(paper_id,actor_id,action,revision) values(pid,j.created_by,'import',1);
  ids:=array_append(ids,pid);
 end loop;
 update private.past_paper_imports set status='review',paper_ids=ids,lease=null,error=null where id=j.id;
end $$;

revoke all on function public.admin_create_past_import_v1(uuid,uuid,uuid[],text,text,text,integer),public.admin_past_import_source_v1(uuid),public.admin_retry_past_import_v1(uuid),public.claim_past_import_v1(),public.finish_past_import_v1(uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.admin_create_past_import_v1(uuid,uuid,uuid[],text,text,text,integer),public.admin_past_import_source_v1(uuid),public.admin_retry_past_import_v1(uuid) to authenticated;
grant execute on function public.claim_past_import_v1(),public.finish_past_import_v1(uuid,uuid,jsonb,text) to service_role;

create function private.wake_past_import_worker() returns void language plpgsql security definer set search_path='' as $$
declare endpoint text; secret text;
begin
 if not exists(select 1 from private.past_paper_imports where status in ('queued','processing')) then return; end if;
 if not pg_try_advisory_xact_lock(hashtextextended('scholau.past.import.wake',0)) then return; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='ingestion_worker_url' limit 1;
 select decrypted_secret into secret from vault.decrypted_secrets where name='ingestion_worker_secret' limit 1;
 if secret is null or endpoint is null then return; end if;
 endpoint:=regexp_replace(endpoint,'/api/material-ingestion/worker/?$','/api/past-paper-import/worker');
 perform net.http_post(url:=endpoint,headers:=jsonb_build_object('Content-Type','application/json','x-ingestion-worker-secret',secret),body:='{}'::jsonb,timeout_milliseconds:=15000);
end $$;
revoke all on function private.wake_past_import_worker() from public,anon,authenticated;
select cron.schedule('scholau-past-import-recovery','* * * * *',$job$select private.wake_past_import_worker();$job$);
