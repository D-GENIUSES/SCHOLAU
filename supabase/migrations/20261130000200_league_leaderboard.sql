-- League membership is derived from lifetime XP; no balances are rewritten.
create or replace function private.league_catalog() returns jsonb
language sql immutable set search_path='' as $$ select '[{"id":"bronze","name":"Bronze","min_xp":0},{"id":"silver","name":"Silver","min_xp":1000},{"id":"gold","name":"Gold","min_xp":3000},{"id":"diamond","name":"Diamond","min_xp":7000},{"id":"ruby","name":"Ruby","min_xp":15000}]'::jsonb $$;
create or replace function private.league_for_xp(p_xp bigint) returns text
language sql immutable set search_path='' as $$
 select item->>'id' from jsonb_array_elements(private.league_catalog()) item
 where (item->>'min_xp')::bigint<=greatest(coalesce(p_xp,0),0)
 order by (item->>'min_xp')::bigint desc limit 1 $$;
revoke all on function private.league_catalog(),private.league_for_xp(bigint) from public,anon,authenticated;
create or replace function public.get_league_leaderboard_v1(p_cursor text default null,p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 v_uid uuid:=private.require_user(); v_limit integer:=least(greatest(coalesce(p_limit,20),1),100);
 v_cursor_total bigint; v_cursor_user uuid; v_cursor_registered timestamptz;
 v_rows jsonb; v_me jsonb; v_total bigint; v_league text; v_leagues jsonb:=private.league_catalog();
begin
 select coalesce((select total from public.user_points where user_id=v_uid),0) into v_total;
 v_league:=private.league_for_xp(v_total);
 if p_cursor is not null then
  begin
   if array_length(string_to_array(p_cursor,':'),1)<>3 or split_part(p_cursor,':',1)<>v_league then raise exception 'league changed'; end if;
   v_cursor_total:=split_part(p_cursor,':',2)::bigint;
   v_cursor_user:=split_part(p_cursor,':',3)::uuid;
   if private.league_for_xp(v_cursor_total)<>v_league then raise exception 'invalid league'; end if;
   select coalesce(a.created_at,p.created_at) into v_cursor_registered from public.profiles p join auth.users a on a.id=p.id where p.id=v_cursor_user;
   if v_cursor_registered is null then raise exception 'invalid cursor'; end if;
  exception when others then perform private.raise_error('VALIDATION_FAILED','Refresh the leaderboard to continue.',jsonb_build_object('cursor','invalid'));
  end;
 end if;
 with eligible as (
  select p.id user_id,private.public_username(p.id) display_name,p.avatar_path,coalesce(up.total,0) total,
   coalesce(a.created_at,p.created_at) registered_at,f.name faculty_name,l.label level_label
  from public.profiles p join auth.users a on a.id=p.id
  left join public.user_points up on up.user_id=p.id
  left join public.faculties f on f.id=p.faculty_id left join public.levels l on l.id=p.level_id
  where p.deactivated_at is null and p.leaderboard_visible and private.league_for_xp(coalesce(up.total,0))=v_league
 ), ranked as (
  select e.*,row_number() over(order by e.total desc,e.registered_at,e.user_id) rank from eligible e
 ), page as (
  select * from ranked r where v_cursor_total is null or r.total<v_cursor_total
   or (r.total=v_cursor_total and (r.registered_at,r.user_id)>(v_cursor_registered,v_cursor_user))
  order by r.total desc,r.registered_at,r.user_id limit v_limit
 )
 select coalesce(jsonb_agg(jsonb_build_object('rank',pg.rank,'user_id',pg.user_id,'display_name',pg.display_name,
  'avatar_path',pg.avatar_path,'xp_total',pg.total,'is_me',pg.user_id=v_uid,'faculty_name',pg.faculty_name,'level_label',pg.level_label)
  order by pg.total desc,pg.registered_at,pg.user_id),'[]'::jsonb),
  (select jsonb_build_object('rank',r.rank,'xp_total',r.total) from ranked r where r.user_id=v_uid)
 into v_rows,v_me from page pg;
 return private.envelope(jsonb_build_object('league_id',v_league,'leagues',v_leagues,'xp_total',v_total,'as_of',now(),'rows',v_rows,'me',v_me,
  'next_cursor',case when jsonb_array_length(v_rows)=v_limit then v_league||':'||(v_rows->(v_limit-1)->>'xp_total')||':'||(v_rows->(v_limit-1)->>'user_id') end));
end $$;

revoke all on function public.get_league_leaderboard_v1(text,integer) from public,anon;
grant execute on function public.get_league_leaderboard_v1(text,integer) to authenticated;
revoke all on function public.get_leaderboard_v1(text,uuid,text,integer) from public,anon,authenticated;
create or replace function private.notify_leaderboard_overtaken() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor public.profiles; recipient record; v_name text; v_registered timestamptz;
begin
  if new.total<=old.total or private.league_for_xp(new.total)<>private.league_for_xp(old.total) then return new; end if;
  select * into actor from public.profiles where id=new.user_id and leaderboard_visible and deactivated_at is null;
  if actor.id is null then return new; end if;
  select coalesce(a.created_at,actor.created_at) into v_registered from auth.users a where a.id=actor.id;
  v_name:=coalesce(private.public_username(actor.id),'Learner');
  for recipient in
    with ranked as (
      select p.id,p.faculty_id,coalesce(up.total,0) as total,
        coalesce(a.created_at,p.created_at) as registered_at,
        row_number() over(order by coalesce(up.total,0) desc,coalesce(a.created_at,p.created_at),p.id) as rank
      from public.profiles p join auth.users a on a.id=p.id
      left join public.user_points up on up.user_id=p.id
      where p.leaderboard_visible and p.deactivated_at is null and private.league_for_xp(coalesce(up.total,0))=private.league_for_xp(new.total)
    )
    select * from ranked r where r.id<>actor.id
      and (-old.total,v_registered,actor.id)>(-r.total,r.registered_at,r.id)
      and (-new.total,v_registered,actor.id)<(-r.total,r.registered_at,r.id)
  loop
      perform private.notification_event(recipient.id,'leaderboard_overtaken',
        '@'||v_name||' overtook you in your league. You are now #'||recipient.rank||'. Earn XP to climb back!',
        '/leaderboard','leaderboard_overtaken:'||actor.id||':'||recipient.id||':'||txid_current()||':'||new.total,
        'activity',jsonb_build_object('actor_id',actor.id,'actor_username',v_name,'scope','league','league_id',private.league_for_xp(new.total),
          'previous_rank',recipient.rank-1,'rank',recipient.rank),now()+interval '24 hours','You have been overtaken');
  end loop;
  return new;
end $$;
CREATE OR REPLACE FUNCTION private.push_relevant(n notifications)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if n.context ? 'course_id' and not exists(select 1 from public.course_offerings o join public.enrollments e on e.offering_id=o.id
   where o.course_id=(n.context->>'course_id')::uuid and o.status='published' and e.user_id=n.user_id and e.ended_at is null) then return false; end if;
 if n.context ? 'battle_id' and not exists(select 1 from public.battles b where b.id=(n.context->>'battle_id')::uuid and b.invited_user_id=n.user_id and b.state='waiting' and b.invitation_expires_at>now() and private.are_friends(n.user_id,b.created_by)) then return false; end if;
 if n.context ? 'accepted_battle_id' and not exists(select 1 from public.battles b where b.id=(n.context->>'accepted_battle_id')::uuid and b.created_by=n.user_id and b.state='ready' and b.ready_deadline>now()) then return false; end if;
 if n.context ? 'friend_low' and not exists(select 1 from public.friendships f where f.user_low=(n.context->>'friend_low')::uuid and f.user_high=(n.context->>'friend_high')::uuid and f.state=n.context->>'friend_state') then return false; end if;
 if n.context ? 'admin_only' and not exists(select 1 from public.user_roles where user_id=n.user_id and role='admin') then return false; end if;
 if n.context ? 'assignment_id' and not exists(select 1 from public.lecturer_course_assignments where user_id=n.user_id and offering_id=(n.context->>'assignment_id')::uuid) then return false; end if;
 if n.context ? 'lesson_id' and not exists(select 1 from public.lessons l join public.lesson_versions v on v.lesson_id=l.id and v.status='published' join public.course_offerings o on o.course_id=l.course_id and o.status='published' join public.enrollments e on e.offering_id=o.id and e.ended_at is null where l.id=(n.context->>'lesson_id')::uuid and e.user_id=n.user_id) then return false; end if;
 if n.context ? 'assessment_id' and not exists(select 1 from public.assessments a join public.assessment_versions v on v.assessment_id=a.id and v.status='published' join public.course_offerings o on o.course_id=a.course_id and o.status='published' join public.enrollments e on e.offering_id=o.id and e.ended_at is null where a.id=(n.context->>'assessment_id')::uuid and e.user_id=n.user_id) then return false; end if;
 if n.context->>'audience'='offering' and not exists(select 1 from public.enrollments where user_id=n.user_id and offering_id=(n.context->>'audience_id')::uuid and ended_at is null) then return false; end if;
 if n.context->>'audience'='role' and not exists(select 1 from public.user_roles where user_id=n.user_id and role=n.context->>'audience_id') then return false; end if;

 if n.kind='study_reminder' and (
   private.lagos_date()::text is distinct from n.context->>'date'
   or exists(select 1 from public.activity_events a where a.user_id=n.user_id and a.local_date=private.lagos_date())
 ) then return false; end if;
 if n.kind='leaderboard_overtaken' and not exists(
   select 1 from public.profiles actor join public.user_points ap on ap.user_id=actor.id
   join auth.users actor_auth on actor_auth.id=actor.id
   join public.profiles recipient on recipient.id=n.user_id
   join auth.users recipient_auth on recipient_auth.id=recipient.id
   left join public.user_points rp on rp.user_id=recipient.id
   where actor.id=(n.context->>'actor_id')::uuid and actor.leaderboard_visible
     and actor.deactivated_at is null and recipient.leaderboard_visible and recipient.deactivated_at is null
     and (-ap.total,coalesce(actor_auth.created_at,actor.created_at),actor.id)
       <(-coalesce(rp.total,0),coalesce(recipient_auth.created_at,recipient.created_at),recipient.id)
     and (n.context->>'scope'='league' and n.context->>'league_id'=private.league_for_xp(ap.total) and private.league_for_xp(ap.total)=private.league_for_xp(coalesce(rp.total,0)))
 ) then return false; end if;
 return true;
end $function$;
