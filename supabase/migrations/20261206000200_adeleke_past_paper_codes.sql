create function private.past_paper_course_key(code text) returns text
language sql immutable set search_path='' as $$
 select case key when 'gst201' then 'auegst201' when 'aueges100' then 'auegst100' else key end
 from (select regexp_replace(lower(code),'[^a-z0-9]','','g') key) codes
$$;
revoke all on function private.past_paper_course_key(text) from public,anon,authenticated;

update private.streak_past_papers set course_code='AUE-GST 201'
where id like 'gst-201-philosophy-chapter-%' and course_code='GST 201';

do $$ declare definition text; needle text := 'regexp_replace(lower(p.course_code),''[^a-z0-9]'','''',''g'')=regexp_replace(lower(c.code),''[^a-z0-9]'','''',''g'')';
begin
 select pg_get_functiondef('public.record_past_paper_activity_v1(uuid,uuid,text,integer)'::regprocedure) into definition;
 if strpos(definition,needle)=0 then raise exception 'Unexpected past-paper course check'; end if;
 execute replace(definition,needle,'private.past_paper_course_key(p.course_code)=private.past_paper_course_key(c.code)');
end $$;

-- Register original practice sets for completion tracking.
insert into private.streak_past_papers (id,course_code,question_count) values
('adeleke-20261206-acc-101-practice','ACC 101',5),
('adeleke-20261206-ams-101-practice','AMS 101',5),
('adeleke-20261206-aue-eco-105-practice','AUE-ECO 105',5),
('adeleke-20261206-aue-gst-131-practice','AUE-GST 131',5),
('adeleke-20261206-aue-mcm-111-practice','AUE-MCM 111',5),
('adeleke-20261206-bua-101-practice','BUA 101',5),
('adeleke-20261206-cms-101-practice','CMS 101',5),
('adeleke-20261206-eco-101-practice','ECO 101',5),
('adeleke-20261206-eco-103-practice','ECO 103',5),
('adeleke-20261206-ent-211-practice','ENT 211',5),
('adeleke-20261206-get-201-practice','GET 201',5),
('adeleke-20261206-get-203-practice','GET 203',5),
('adeleke-20261206-get-205-practice','GET 205',5),
('adeleke-20261206-get-207-practice','GET 207',5),
('adeleke-20261206-get-209-practice','GET 209',5),
('adeleke-20261206-get-211-practice','GET 211',5),
('adeleke-20261206-mcm-101-practice','MCM 101',5),
('adeleke-20261206-mcm-103-practice','MCM 103',5),
('adeleke-20261206-mcm-105-practice','MCM 105',5),
('adeleke-20261206-mcm-107-practice','MCM 107',5)
on conflict(id) do update set course_code=excluded.course_code,question_count=excluded.question_count;
