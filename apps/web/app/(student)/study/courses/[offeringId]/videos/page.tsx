"use client";

import Link from "next/link";
import { ArrowLeft, Video } from "lucide-react";
import { useParams } from "next/navigation";
import { useCourseOverview, useLesson } from "@scholau/api/react";
import { LessonClips } from "@/components/lesson/lesson-clips";
import { ErrorState, LoadingState } from "@/components/ui/states";

function LessonVideos({ id, title }: { id: string; title: string }) { const lesson = useLesson(id); if (!lesson.data) return null; return <section className="course-video-group"><h2>{title}</h2><LessonClips lesson={lesson.data}/></section>; }
export default function CourseVideosPage() {
  const { offeringId } = useParams<{ offeringId: string }>(); const overview = useCourseOverview(offeringId);
  if (overview.isPending) return <LoadingState label="Loading course videos" variant="course"/>;
  if (overview.isError || !overview.data) return <ErrorState error={overview.error} title="Could not load course videos"/>;
  const lessons = overview.data.modules.flatMap(module => module.lessons.map(lesson => ({ id: lesson.lesson_id, title: lesson.title })));
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>{overview.data.course.code}</p><h1>YouTube Videos</h1><span>Videos from published course lessons</span></header>{lessons.length ? lessons.map(lesson => <LessonVideos key={lesson.id} {...lesson}/>) : <div className="course-subpage-empty"><Video size={28}/><strong>No course videos yet</strong><p>Reviewed videos attached to course lessons will appear here.</p></div>}</main>;
}
