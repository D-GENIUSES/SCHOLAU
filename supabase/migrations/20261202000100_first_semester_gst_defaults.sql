-- Required first semester courses shared by Adeleke departments.
create temp table gst_defaults on commit drop as
select d.university_id, d.id department_id, l.id level_id, c.id course_id,
       c.code, c.title, v.units, v.position
from public.universities u
join public.departments d on d.university_id = u.id and d.active
join public.levels l on l.university_id = u.id and l.sort_order = 100 and l.active
cross join (values ('AUE-GST 100',0,1), ('AUE-GST 101',2,2), ('GST 111',2,3)) v(code,units,position)
join public.courses c on c.code = v.code
where u.slug = 'adeleke-university-ede-osun-state';

do $$ begin
  if (select count(distinct course_id) from gst_defaults) <> 3 then
    raise exception 'Expected three existing GST courses';
  end if;
end $$;

insert into public.curriculum_courses
  (university_id, department_id, level_id, semester_number, course_id, unit_count,
   requirement_status, position, source_reference, source_code, source_title)
select university_id, department_id, level_id, 1, course_id, units, 'R', position,
       'University-wide first semester GST requirement', code, title
from gst_defaults
on conflict (department_id,level_id,semester_number,course_id) do update
set requirement_status = 'R', active = true, elective_group = null;

insert into public.course_offerings
  (university_id,department_id,level_id,semester_id,course_id,unit_count,
   requirement_status,status,source_code,source_title)
select g.university_id,g.department_id,g.level_id,s.id,g.course_id,g.units,
       'R','published',g.code,g.title
from gst_defaults g
join public.academic_periods ap on ap.university_id=g.university_id and ap.active
join public.semesters s on s.academic_period_id=ap.id and s.active and s.sort_order=1
on conflict (course_id,department_id,level_id,semester_id) do update
set status='published', requirement_status='R', elective_group=null;
