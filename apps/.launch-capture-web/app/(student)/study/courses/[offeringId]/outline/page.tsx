"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useCourseOverview } from "@scholau/api/react";
import { CourseLearningMap } from "@/components/home/course-learning-map";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { resolveContinueLessonId } from "@/lib/continue-lesson";

export default function CourseOutlinePage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const overview = useCourseOverview(offeringId);
  if (overview.isPending) return <LoadingState label="Loading course outline" variant="course"/>;
  if (overview.isError || !overview.data) return <ErrorState error={overview.error} title="Could not load course outline"/>;
  const data = overview.data;
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>{data.course.code}</p><h1>Course Outline</h1><span>{data.course.title}</span></header>{data.modules.length ? <CourseLearningMap overview={data} continueLessonId={resolveContinueLessonId(data.modules)} preview={false}/> : <EmptyState title="No outline published yet" description="Course topics and lessons will appear here when they are ready."/>}</main>;
}
