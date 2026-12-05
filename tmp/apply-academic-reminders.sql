-- Deploy the engagement-email worker with the academic template before applying.
begin;
alter table private.engagement_email_jobs drop constraint engagement_email_jobs_kind_check;
alter table private.engagement_email_jobs add constraint engagement_email_jobs_kind_check
  check (kind in ('notifications', 'streak', 'academic'));

-- Self-reported details count too: students outside the course catalogue may
-- legitimately have no academic IDs. This predicate grants no permissions.
create function private.needs_academic_email(p_user_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = p_user_id
      and (p.university_id is null or p.faculty_id is null or p.department_id is null
        or p.level_id is null or p.academic_period_id is null or p.semester_id is null)
      and not coalesce(
        jsonb_typeof(u.raw_user_meta_data->'academic_profile') = 'object'
        and nullif(btrim(u.raw_user_meta_data->'academic_profile'->>'universitySlug'), '') is not null
        and length(btrim(u.raw_user_meta_data->'academic_profile'->>'faculty')) between 2 and 200
        and length(btrim(u.raw_user_meta_data->'academic_profile'->>'department')) between 2 and 200
        and u.raw_user_meta_data->'academic_profile'->>'currentSemester' in ('first', 'second', 'third'), false)
  )
$$;
revoke all on function private.needs_academic_email(uuid) from public, anon, authenticated;

create or replace function private.engagement_email_candidates(p_now timestamptz)
returns table (user_id uuid, kind text, episode text)
language sql stable set search_path = '' as $$
  -- One reminder per account, including unfinished signups from the last week.
  select u.id, 'academic', 'signup'
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.created_at <= p_now - interval '5 hours'
    and u.created_at > p_now - interval '7 days'
    and u.email_confirmed_at is not null and nullif(btrim(u.email), '') is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= p_now)
    and p.deactivated_at is null and p.registration_kind = 'student'
    and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'student')
    and not exists (select 1 from private.pending_registrations r where r.user_id = u.id and r.kind in ('managed', 'google_lecturer'))
    and private.needs_academic_email(u.id)
    and not exists (select 1 from private.engagement_email_opt_outs o where o.user_id = u.id)

  union all

  select u.id, 'notifications', 'signup'
  from auth.users u
  join public.profiles p on p.id = u.id
  join private.engagement_email_config c on u.created_at >= c.starts_at
  where u.created_at <= p_now - interval '5 hours'
    and u.created_at > p_now - interval '24 hours'
    and u.email_confirmed_at is not null and nullif(btrim(u.email), '') is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= p_now)
    and p.deactivated_at is null
    and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'student')
    and exists (select 1 from private.welcome_email_events e where e.user_id = u.id)
    and not private.needs_academic_email(u.id)
    and private.push_allowed(u.id)
    and not exists (select 1 from public.push_tokens t where t.user_id = u.id)
    and not exists (select 1 from private.notification_preferences n where n.user_id = u.id and n.configured)
    and not exists (select 1 from private.engagement_email_opt_outs o where o.user_id = u.id)

  union all

  select u.id, 'streak', a.local_date::text
  from private.user_presence s
  join auth.users u on u.id = s.user_id
  join public.profiles p on p.id = u.id
  cross join private.engagement_email_config c
  join lateral (
    select e.local_date, e.created_at
    from public.activity_events e where e.user_id = u.id
    order by e.local_date desc, e.created_at desc limit 1
  ) a on true
  where s.seen_at <= p_now - interval '48 hours'
    and greatest(s.seen_at, u.last_sign_in_at, a.created_at) <= p_now - interval '48 hours'
    and a.local_date <= private.lagos_date(p_now) - 2
    and a.created_at >= c.starts_at
    and u.email_confirmed_at is not null and nullif(btrim(u.email), '') is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= p_now)
    and p.deactivated_at is null
    and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'student')
    and not exists (select 1 from private.engagement_email_opt_outs o where o.user_id = u.id)
$$;
revoke all on function private.engagement_email_candidates(timestamptz) from public, anon, authenticated;

insert into supabase_migrations.schema_migrations(version,name,statements) values ('20261205000100','academic_onboarding_email_jobs',ARRAY['-- Deploy the engagement-email worker with the academic template before applying.
begin;
alter table private.engagement_email_jobs drop constraint engagement_email_jobs_kind_check;
alter table private.engagement_email_jobs add constraint engagement_email_jobs_kind_check
  check (kind in (''notifications'', ''streak'', ''academic''));

-- Self-reported details count too: students outside the course catalogue may
-- legitimately have no academic IDs. This predicate grants no permissions.
create function private.needs_academic_email(p_user_id uuid) returns boolean
language sql stable set search_path = '''' as $$
  select exists (
    select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = p_user_id
      and (p.university_id is null or p.faculty_id is null or p.department_id is null
        or p.level_id is null or p.academic_period_id is null or p.semester_id is null)
      and not coalesce(
        jsonb_typeof(u.raw_user_meta_data->''academic_profile'') = ''object''
        and nullif(btrim(u.raw_user_meta_data->''academic_profile''->>''universitySlug''), '''') is not null
        and length(btrim(u.raw_user_meta_data->''academic_profile''->>''faculty'')) between 2 and 200
        and length(btrim(u.raw_user_meta_data->''academic_profile''->>''department'')) between 2 and 200
        and u.raw_user_meta_data->''academic_profile''->>''currentSemester'' in (''first'', ''second'', ''third''), false)
  )
$$;
revoke all on function private.needs_academic_email(uuid) from public, anon, authenticated;

create or replace function private.engagement_email_candidates(p_now timestamptz)
returns table (user_id uuid, kind text, episode text)
language sql stable set search_path = '''' as $$
  -- One reminder per account, including unfinished signups from the last week.
  select u.id, ''academic'', ''signup''
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.created_at <= p_now - interval ''5 hours''
    and u.created_at > p_now - interval ''7 days''
    and u.email_confirmed_at is not null and nullif(btrim(u.email), '''') is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= p_now)
    and p.deactivated_at is null and p.registration_kind = ''student''
    and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = ''student'')
    and not exists (select 1 from private.pending_registrations r where r.user_id = u.id and r.kind in (''managed'', ''google_lecturer''))
    and private.needs_academic_email(u.id)
    and not exists (select 1 from private.engagement_email_opt_outs o where o.user_id = u.id)

  union all

  select u.id, ''notifications'', ''signup''
  from auth.users u
  join public.profiles p on p.id = u.id
  join private.engagement_email_config c on u.created_at >= c.starts_at
  where u.created_at <= p_now - interval ''5 hours''
    and u.created_at > p_now - interval ''24 hours''
    and u.email_confirmed_at is not null and nullif(btrim(u.email), '''') is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= p_now)
    and p.deactivated_at is null
    and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = ''student'')
    and exists (select 1 from private.welcome_email_events e where e.user_id = u.id)
    and not private.needs_academic_email(u.id)
    and private.push_allowed(u.id)
    and not exists (select 1 from public.push_tokens t where t.user_id = u.id)
    and not exists (select 1 from private.notification_preferences n where n.user_id = u.id and n.configured)
    and not exists (select 1 from private.engagement_email_opt_outs o where o.user_id = u.id)

  union all

  select u.id, ''streak'', a.local_date::text
  from private.user_presence s
  join auth.users u on u.id = s.user_id
  join public.profiles p on p.id = u.id
  cross join private.engagement_email_config c
  join lateral (
    select e.local_date, e.created_at
    from public.activity_events e where e.user_id = u.id
    order by e.local_date desc, e.created_at desc limit 1
  ) a on true
  where s.seen_at <= p_now - interval ''48 hours''
    and greatest(s.seen_at, u.last_sign_in_at, a.created_at) <= p_now - interval ''48 hours''
    and a.local_date <= private.lagos_date(p_now) - 2
    and a.created_at >= c.starts_at
    and u.email_confirmed_at is not null and nullif(btrim(u.email), '''') is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= p_now)
    and p.deactivated_at is null
    and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = ''student'')
    and not exists (select 1 from private.engagement_email_opt_outs o where o.user_id = u.id)
$$;
revoke all on function private.engagement_email_candidates(timestamptz) from public, anon, authenticated;

commit;
']);
commit;
