-- Count verified game completions, submitted class quizzes and self-assessed past papers.
alter table public.activity_events drop constraint activity_events_kind_check;
alter table public.activity_events add constraint activity_events_kind_check check(kind in ('lesson_completed','assessment_completed','battle_completed','puzzle_completed','past_paper_completed','quiz_completed'));

create function private.record_puzzle_streak_activity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.completed and (tg_op='INSERT' or not old.completed) then
   insert into public.activity_events(user_id,kind,source_id,local_date)
   values(new.user_id,'puzzle_completed',new.id,private.lagos_date()) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.record_puzzle_streak_activity() from public,anon,authenticated;
create trigger puzzle_streak_activity after insert or update on private.puzzle_runs for each row execute function private.record_puzzle_streak_activity();

create function private.record_quiz_streak_activity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.submitted_at is not null and (tg_op='INSERT' or old.submitted_at is null)
 and exists(select 1 from jsonb_each(new.answers) a where a.value<>'null'::jsonb and a.value::text not in ('""','{}')) then
   insert into public.activity_events(user_id,kind,source_id,local_date)
   values(new.user_id,'quiz_completed',new.id,private.lagos_date()) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.record_quiz_streak_activity() from public,anon,authenticated;
create trigger quiz_streak_activity after insert or update on private.lecturer_course_quiz_attempts for each row execute function private.record_quiz_streak_activity();

-- Paper content remains in the app. This allowlist validates course and answer count,
-- and records participation only: no grading, exam result, or XP is claimed.
create table private.streak_past_papers(id text primary key,course_code text not null,question_count integer not null check(question_count>0));
alter table private.streak_past_papers enable row level security;
revoke all on private.streak_past_papers from public,anon,authenticated;
insert into private.streak_past_papers values
('phy-102-2016-2017','PHY 102',8),
('ges-112-2016','AUE-GST 102',27),
('ges-112-2019-extension','AUE-GST 102',28),
('ges-112-2021-2022','AUE-GST 102',97),
('gst-111-practice','GST 111',49),
('gst-112-practice','GST 112',85),
('cos-101-practice','COS 101',65),
('sta-111-statistics-practice','STA 111',41),
('sta-112-probability-practice','STA 112',72),
('chm-101-source-practice','CHM 101',64),
('mth-101-source-practice','MTH 101',96),
('phy-101-source-practice','PHY 101',32),
('phy-107-source-practice','PHY 107',16),
('bio-101-curated-practice','BIO 101',222),
('cos-102-curated-practice','COS 102',30),
('aue-csc-104-curated-practice','AUE-CSC 104',25),
('mth-102-curated-practice','MTH 102',10),
('aue-gst-100-original-practice','AUE-GST 100',10),
('aue-gst-101-original-practice','AUE-GST 101',10),
('phy-108-original-practice','PHY 108',10),
('computing-20261130-csc-301-practice','CSC 301',4),
('computing-20261130-aue-csc-301-practice','AUE-CSC 301',4),
('computing-20261130-csc-309-practice','CSC 309',3),
('computing-20261130-cyb-305-practice','CYB 305',3),
('computing-20261130-aue-csc-303-practice','AUE-CSC 303',2),
('computing-20261130-ict-305-practice','ICT 305',3),
('computing-20261130-dts-304-practice','DTS 304',2),
('computing-20261130-csc-308-practice','CSC 308',3),
('computing-20261130-aue-csc-202-practice','AUE-CSC 202',2),
('computing-20261130-csc-322-practice','CSC 322',2),
('computing-20261130-ins-204-practice','INS 204',2),
('computing-20261130-csc-309-midsemester-2025','CSC 309',3),
('computing-20261130-csc-309-sample','CSC 309',20),
('computing-20261130-csc-308-assignment','CSC 308',12),
('computing-20261130-csc-301-tutorial','CSC 301',20),
('computing-20261130-automata-exercises','AUE-CSC 301',35),
('computing-20261130-automata-supplementary-exercises','AUE-CSC 301',21),
('computing-20261130-csc-322-test','CSC 322',12);

create function public.record_past_paper_activity_v1(p_completion_id uuid,p_offering_id uuid,p_paper_id text,p_answered integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=private.require_user(); offering public.course_offerings;
begin
 offering:=private.require_offering_enrollment(u,p_offering_id);
 if p_completion_id is null or p_answered is null or not exists(
   select 1 from private.streak_past_papers p join public.courses c on c.id=offering.course_id
   where p.id=p_paper_id and regexp_replace(lower(p.course_code),'[^a-z0-9]','','g')=regexp_replace(lower(c.code),'[^a-z0-9]','','g')
   and p_answered between 1 and p.question_count
 ) then perform private.raise_error('VALIDATION_FAILED','Complete at least one question in an available paper.'); end if;
 insert into public.activity_events(user_id,kind,source_id,local_date)
 values(u,'past_paper_completed',p_completion_id,private.lagos_date()) on conflict do nothing;
 return jsonb_build_object('streak',private.streak(u));
end $$;
revoke all on function public.record_past_paper_activity_v1(uuid,uuid,text,integer) from public,anon;
grant execute on function public.record_past_paper_activity_v1(uuid,uuid,text,integer) to authenticated;
