create table private.past_paper_assets (
 id uuid primary key, paper_id text not null references private.past_paper_bank,
 object_key text not null, width integer not null, height integer not null,
 created_by uuid not null references auth.users, created_at timestamptz not null default now()
);
alter table private.past_paper_assets enable row level security;
revoke all on private.past_paper_assets from public,anon,authenticated;
create function public.admin_register_past_asset_v1(p_id uuid,p_paper_id text,p_width integer,p_height integer) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=private.require_admin();
begin
 if p_width not between 1 and 6000 or p_height not between 1 and 6000 then raise exception 'Invalid image dimensions'; end if;
 insert into private.past_paper_assets(id,paper_id,object_key,width,height,created_by) values(p_id,p_paper_id,'past-paper-images/'||p_id::text||'.webp',p_width,p_height,u);
end $$;
create function public.get_past_asset_v1(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=private.require_user(); a private.past_paper_assets;
begin
 select * into a from private.past_paper_assets where id=p_id;
 if a.id is null then perform private.raise_error('NOT_FOUND','Image not found.'); end if;
 if not private.user_is_admin(u) and not exists(
  select 1 from private.past_paper_versions v join private.past_paper_bank b on b.id=v.paper_id
  join public.course_offerings o on o.course_id=v.course_id and o.university_id=v.university_id
  join public.enrollments e on e.offering_id=o.id and e.user_id=u and e.ended_at is null
  where v.paper_id=a.paper_id and (cardinality(v.department_ids)=0 or o.department_id=any(v.department_ids))
  and ((b.deleted_at is null and b.published_revision=v.revision) or exists(select 1 from private.past_paper_sessions s where s.user_id=u and s.offering_id=o.id and s.paper_id=v.paper_id and s.revision=v.revision))
  and exists(select 1 from jsonb_array_elements(v.document->'questions') q where q->'sourceImage'->>'src'='/api/past-paper-image?id='||a.id::text)
 ) then perform private.raise_error('NOT_FOUND','Image not found.'); end if;
 return jsonb_build_object('object_key',a.object_key);
end $$;
revoke all on function public.admin_register_past_asset_v1(uuid,text,integer,integer),public.get_past_asset_v1(uuid) from public,anon;
grant execute on function public.admin_register_past_asset_v1(uuid,text,integer,integer),public.get_past_asset_v1(uuid) to authenticated;
