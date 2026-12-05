import type { HomeSummary } from "@scholau/api";

/** Real public course samples available to visitors without an account. */
export const guestCourses = [
  {
    id: "sta-111",
    code: "STA 111",
    title: "Descriptive Statistics",
    description: "Practice lessons for STA 111 Descriptive Statistics at Adeleke University. These are study notes, not past examination papers.",
    topics: 11,
    lessons: 22,
    questions: 104,
  },
  {
    id: "sta-112",
    code: "STA 112",
    title: "Probability I",
    description: "Practice lessons for STA 112 Probability I at Adeleke University. These are study notes, not past papers.",
    topics: 20,
    lessons: 40,
    questions: 198,
  },
  {
    id: "sta-121",
    code: "STA 121",
    title: "Statistical Inference I",
    description: "Practice lessons for STA 121 Statistical Inference I at Adeleke University. These are study notes, not past papers.",
    topics: 11,
    lessons: 22,
    questions: 98,
  },
  {
    id: "bio-101",
    code: "BIO 101",
    title: "General Biology I",
    description: "BIO 101 lessons from the chapter 1–7 notes. Practice questions, not past papers.",
    topics: 7,
    lessons: 21,
    questions: 10,
  },
] as const;

export const guestCourseOptions: HomeSummary["enrolled_courses"] = guestCourses.map((course) => ({
  offering_id: course.id,
  course_id: course.id,
  code: course.code,
  title: course.title,
  lessons_total: course.lessons,
  lessons_completed: 0,
}));
