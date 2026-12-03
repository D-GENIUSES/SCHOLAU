begin;

create table private.student_timetables (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  slots jsonb not null default '[]',
  timezone text not null default 'Africa/Lagos'
);
alter table private.student_timetables enable row level security;
revoke all on private.student_timetables from public, anon, authenticated;

create function public.get_my_timetable_v1() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); result jsonb;
begin
  select jsonb_build_object('slots', slots, 'timezone', timezone) into result
  from private.student_timetables where user_id = u;
  return private.envelope(coalesce(result, jsonb_build_object('slots', null, 'timezone', 'Africa/Lagos')));
end $$;

create function public.save_my_timetable_v1(p_slots jsonb, p_timezone text default 'Africa/Lagos') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); s record;
begin
  if not exists(select 1 from public.user_roles where user_id = u and role = 'student') then
    perform private.raise_error('FORBIDDEN');
  end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then
    perform private.raise_error('VALIDATION_FAILED');
  end if;
  if jsonb_array_length(p_slots) > 100 or not exists(select 1 from pg_timezone_names where name = p_timezone) then
    perform private.raise_error('VALIDATION_FAILED');
  end if;
  for s in select * from jsonb_to_recordset(p_slots) as x(id text, "courseId" uuid, day integer, start text, "end" text, notes text) loop
    if s.id is null or s.id <> s."courseId"::text || ':' || s.day::text
      or s.day is null or s.day not between 0 and 6
      or s.start is null or s.start !~ '^(0[8-9]|1[0-6]):[0-5][0-9]$'
      or s."end" is null or s."end" !~ '^((0[8-9]|1[0-6]):[0-5][0-9]|17:00)$'
      or s."end" <= s.start or s.notes is null or length(s.notes) > 1000
      or not exists(select 1 from public.enrollments where user_id = u and offering_id = s."courseId" and ended_at is null) then
      perform private.raise_error('VALIDATION_FAILED', 'Choose valid times for an enrolled course.');
    end if;
  end loop;
  if (select count(*) <> count(distinct x->>'id') from jsonb_array_elements(p_slots) x) then
    perform private.raise_error('VALIDATION_FAILED');
  end if;
  -- Serializes saves with the scheduler so a removed class cannot enqueue an old alert.
  perform pg_advisory_xact_lock(hashtextextended('scholau.timetable', 0));
  insert into private.student_timetables(user_id, slots, timezone) values(u, p_slots, p_timezone)
  on conflict(user_id) do update set slots = excluded.slots, timezone = excluded.timezone;
  update public.notifications set expires_at = now()
  where user_id = u and kind = 'lecture_reminder' and expires_at > now()
    and not exists (
      select 1 from jsonb_array_elements(p_slots) item(value)
      where item.value = context->'slot' and p_timezone = context->>'timezone'
    );
  return private.envelope(jsonb_build_object('slots', p_slots, 'timezone', p_timezone));
end $$;

revoke all on function public.get_my_timetable_v1(), public.save_my_timetable_v1(jsonb, text) from public, anon;
grant execute on function public.get_my_timetable_v1(), public.save_my_timetable_v1(jsonb, text) to authenticated;

create function private.send_timetable_reminders(p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  perform pg_advisory_xact_lock(hashtextextended('scholau.timetable', 0));
  for r in
    select t.user_id, t.timezone, s.value as slot, c.code,
      ((p_now at time zone t.timezone)::date + (s.value->>'start')::time) at time zone t.timezone as starts_at
    from private.student_timetables t
    cross join lateral jsonb_array_elements(t.slots) s(value)
    join public.enrollments e on e.user_id = t.user_id and e.offering_id = (s.value->>'courseId')::uuid and e.ended_at is null
    join public.course_offerings o on o.id = e.offering_id and o.status = 'published'
    join public.courses c on c.id = o.course_id
    join public.user_roles ur on ur.user_id = t.user_id and ur.role = 'student'
    where extract(dow from p_now at time zone t.timezone)::integer = (s.value->>'day')::integer
      and date_trunc('minute', p_now at time zone t.timezone) =
        (p_now at time zone t.timezone)::date + (s.value->>'start')::time - interval '1 hour'
  loop
    perform private.notification_event(r.user_id, 'lecture_reminder',
      r.code || ' lecture starts in 1 hour, at ' || (r.slot->>'start') || '.',
      '/timetable', 'lecture-reminder:' || r.user_id || ':' || (r.slot->>'id') || ':' || r.starts_at::text,
      'reminder', jsonb_build_object('offering_id', r.slot->>'courseId', 'slot', r.slot, 'timezone', r.timezone),
      r.starts_at, 'Upcoming lecture');
  end loop;
end $$;
revoke all on function private.send_timetable_reminders(timestamptz) from public, anon, authenticated;
select cron.schedule('scholau-timetable-reminders', '* * * * *', $$select private.send_timetable_reminders()$$);
commit;
