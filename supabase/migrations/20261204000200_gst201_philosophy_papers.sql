-- Register GST 201 chapter practice sets for completion streaks.
insert into private.streak_past_papers (id, course_code, question_count) values
('gst-201-philosophy-chapter-1', 'GST 201', 20),
('gst-201-philosophy-chapter-2', 'GST 201', 20),
('gst-201-philosophy-chapter-3', 'GST 201', 20),
('gst-201-philosophy-chapter-4', 'GST 201', 20),
('gst-201-philosophy-chapter-5', 'GST 201', 20),
('gst-201-philosophy-chapter-6', 'GST 201', 20),
('gst-201-philosophy-chapter-7', 'GST 201', 20),
('gst-201-philosophy-chapter-8', 'GST 201', 20),
('gst-201-philosophy-chapter-9', 'GST 201', 20),
('gst-201-philosophy-chapter-10', 'GST 201', 20)
on conflict (id) do update set course_code = excluded.course_code, question_count = excluded.question_count;
