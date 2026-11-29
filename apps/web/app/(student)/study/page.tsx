"use client";

import Link from "next/link";
import { useHomeSummary } from "@scholau/api/react";
import { ErrorState, LoadingState } from "@/components/ui/states";

export default function StudyIndexPage() {
  const summary = useHomeSummary();
  if (summary.isPending) return <LoadingState label="Loading your coursesâ€¦" />;
  if (summary.isError) return <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />;
  const courses = summary.data.enrolled_courses;
  return (
    <section className="mx-auto grid max-w-3xl gap-4">
      <header className="rounded-card bg-brand-primary p-4 text-white">
        <h1 className="text-2xl font-semibold">Study</h1>
        <p>{courses.length} enrolled {courses.length === 1 ? "course" : "courses"}</p>
      </header>
      <Link href="/classrooms" className="flex min-h-12 items-center justify-between rounded-control border border-line px-4 font-semibold text-brand-primary">
        Classrooms <span aria-hidden>→</span>
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Your courses</h2>
        {courses.length > 0 && <Link className="inline-flex min-h-11 items-center font-semibold text-brand-primary" href="/onboarding/courses">Edit courses</Link>}
      </div>
      {courses.length === 0 && <Link href="/onboarding/courses">Choose your courses</Link>}
      <ul className="grid gap-3">
        {courses.map(course => (
          <li key={course.offering_id}>
            <Link className="grid gap-1 rounded-control border border-line p-4" href={`/study/courses/${course.offering_id}`}>
              <strong className="text-brand-primary">{course.code}</strong><span className="break-words">{course.title}</span>
              <small>{course.lessons_completed} of {course.lessons_total} lessons completed</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
