"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Check, ChevronRight } from "lucide-react";
import { use } from "react";
import { useCourseOverview } from "@scholau/api/react";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { courseMaterialOutline } from "@/lib/course-material-outline";
import styles from "./materials.module.css";

export default function CourseMaterialsPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = use(params);
  const overview = useCourseOverview(offeringId);
  const data = overview.data;
  const modules = courseMaterialOutline(data?.modules ?? []);
  const count = modules.reduce((total, module) => total + module.lessons.length, 0);
  const coursePath = `/study/courses/${data?.offering_id ?? offeringId}`;

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href={coursePath} aria-label="Back to course"><ArrowLeft size={19} /></Link>
      <h1>{data ? `${data.course.code} Course Material` : "Course Material"}</h1>
    </header>
    {overview.isPending ? <LoadingState label="Loading course material…" /> : null}
    {overview.isError ? <ErrorState error={overview.error} onRetry={() => void overview.refetch()} /> : null}
    {data && count === 0 ? <div className="course-subpage-empty"><BookOpen size={28} /><strong>No course material yet</strong><p>Published lessons will appear here, organised by topic.</p></div> : null}
    {data && count > 0 ? <div className={styles.topics}>
      {modules.map((module, index) => <section key={module.id} aria-labelledby={`topic-${module.id}`}>
        <h2 className={styles.topic} id={`topic-${module.id}`}><span>Topic {index + 1}</span>{module.title}</h2>
        <ul className={styles.list}>{module.lessons.map(lesson => <li key={lesson.lesson_id}>
          <Link className={styles.row} href={`/study/lessons/${lesson.lesson_id}`}>
            <span className={styles.cover} aria-hidden="true"><BookOpen size={27} strokeWidth={1.5} /></span>
            <span className={styles.content}>
              <strong>{lesson.title}</strong>
              <span className={styles.metadata}><span>Lesson notes</span>{lesson.estimated_minutes > 0 ? <span>{lesson.estimated_minutes} min</span> : null}</span>
              <span className={styles.progressLine}><span className={styles.track} role="progressbar" aria-label={`${lesson.title} completion`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={lesson.progress}><span style={{ width: `${lesson.progress}%` }} /></span><span className={styles.percent}>{lesson.progress}%</span></span>
            </span>
            {lesson.progress === 100 ? <Check className={styles.done} size={17} aria-label="Completed" /> : <ChevronRight className={styles.chevron} size={16} aria-hidden="true" />}
          </Link>
        </li>)}</ul>
      </section>)}
    </div> : null}
  </main>;
}
