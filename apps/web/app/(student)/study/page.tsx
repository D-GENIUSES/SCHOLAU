"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpenCheck,
  Calculator,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  HandHeart,
  ListChecks,
  Pencil,
  UsersRound,
} from "lucide-react";
import { useHomeSummary, useProfile } from "@scholau/api/react";
import { ErrorState, LoadingState } from "@/components/ui/states";

export default function StudyIndexPage() {
  const summary = useHomeSummary();
  const profile = useProfile();
  const [toolsOpen, setToolsOpen] = useState(true);
  const courses = summary.data?.enrolled_courses ?? [];
  const firstCourse = courses[0];
  const academic = profile.data?.academic;
  const level = academic?.level.label;
  const levelNumber = level?.match(/\b(\d{3})\s*level\b/i);
  const yearLabel = levelNumber
    ? `Year ${Math.floor(Number(levelNumber[1]) / 100)}`
    : level ?? "Academic year not set";

  if (summary.isPending) return <LoadingState label="Loading your courses" variant="course" />;
  if (summary.isError) return <ErrorState error={summary.error} title="Could not load your study page" />;

  const tools = [
    { label: "Timetable", icon: CalendarDays, href: "/home#plan-your-day" },
    { label: "Tasks", icon: ListChecks, href: "/home#plan-your-day" },
    { label: "Calendar", icon: CalendarRange, href: "/home#plan-your-day" },
    { label: "Countdown", icon: Clock3, href: "/home#plan-your-day" },
    { label: "Contribute", icon: HandHeart, unavailable: true },
    { label: "CGPA", icon: Calculator, unavailable: true },
    { label: "Attendance", icon: UsersRound, unavailable: true },
    {
      label: "Assessments",
      icon: ClipboardList,
      href: firstCourse ? `/study/courses/${firstCourse.offering_id}/assessments` : undefined,
      unavailable: !firstCourse,
    },
    {
      label: "Assignment",
      icon: ClipboardCheck,
      href: firstCourse ? `/study/courses/${firstCourse.offering_id}` : undefined,
      unavailable: !firstCourse,
    },
  ];

  return (
    <div className="study-index">
      <header className="study-page-heading">
        <h1>Study</h1>
      </header>

      <section className="study-semester-card" aria-label="Current semester summary">
        <div className="study-semester-heading">
          <div>
            <p className="study-semester-kicker">Current semester</p>
            <h2>{yearLabel}</h2>
            <p className="study-semester-name">{academic?.semester.label ?? "Semester not set"}</p>
          </div>
          <Link className="study-semester-change" href="/profile">
            <Pencil size={15} aria-hidden />
            Change Semester
          </Link>
        </div>
        {profile.isError ? (
          <p className="study-semester-error" role="status">Academic details are currently unavailable.</p>
        ) : null}
        <div className="study-semester-stats">
          <div><strong>{courses.length}</strong><span>Courses</span></div>
          <div><strong>—</strong><span>Units</span></div>
          <div><strong>—</strong><span>Current GPA</span></div>
        </div>
      </section>

      <section className="study-tools-panel">
        <button
          className="study-tools-heading"
          type="button"
          aria-expanded={toolsOpen}
          onClick={() => setToolsOpen((open) => !open)}
        >
          <span>Study Tools</span>
          {toolsOpen ? <ChevronUp size={19} aria-hidden /> : <ChevronDown size={19} aria-hidden />}
        </button>
        {toolsOpen ? (
          <div className="study-tools-grid">
            {tools.map(({ label, icon: Icon, href, unavailable }) => {
              const content = (
                <>
                  <span className="study-tool-icon"><Icon size={22} strokeWidth={1.8} aria-hidden /></span>
                  <span className="study-tool-label">{label}</span>
                </>
              );
              return href && !unavailable ? (
                <Link className="study-tool" href={href} key={label}>{content}</Link>
              ) : (
                <span
                  className="study-tool study-tool-unavailable"
                  aria-disabled="true"
                  aria-label={`${label}, coming soon`}
                  title="Coming soon"
                  key={label}
                >
                  {content}
                </span>
              );
            })}
          </div>
        ) : null}
      </section>

      <section className="study-courses-section">
        <div className="study-courses-heading">
          <h2>Your Courses</h2>
          <div className="study-course-heading-actions">
            <Link className="study-classrooms-link" href="/classrooms">
              <BookOpenCheck size={14} aria-hidden />
              Classrooms
            </Link>
            <Link className="study-edit-courses" href="/onboarding/courses">Edit Courses</Link>
          </div>
        </div>
        {courses.length ? (
          <div className="study-course-list">
            {courses.map((course, index) => (
              <Link
                className="study-course-row"
                href={`/study/courses/${course.offering_id}`}
                key={course.offering_id}
              >
                <span className="study-course-number">{index + 1}</span>
                <span className="study-course-copy">
                  <span className="study-course-meta">
                    <strong>{course.code}</strong>
                    <span className="study-course-lessons">{course.lessons_total} lessons</span>
                  </span>
                  <span className="study-course-title">{course.title}</span>
                </span>
                <ChevronRight className="study-course-chevron" size={19} aria-hidden />
              </Link>
            ))}
          </div>
        ) : (
          <div className="study-empty-courses">
            <p>No courses selected yet.</p>
            <Link href="/onboarding/courses">Choose Courses</Link>
          </div>
        )}
      </section>
    </div>
  );
}
