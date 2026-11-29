"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useCourseOverview } from "@scholau/api/react";
import { CourseLightAssignments } from "@/components/lesson/course-light-assignments";
import { ErrorState, LoadingState } from "@/components/ui/states";

export default function CourseAssignmentsPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const overview = useCourseOverview(offeringId);
  if (overview.isPending) return <LoadingState label="Loading assignments" variant="course"/>;
  if (overview.isError || !overview.data) return <ErrorState error={overview.error} title="Could not load assignments"/>;
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>{overview.data.course.code}</p><h1>Assignment</h1><span>Tasks set by your lecturer for this course</span></header><CourseLightAssignments offeringId={offeringId} showEmptyState/></main>;
}
