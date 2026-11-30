"use client";

import { ArrowLeft, BookOpen, ClipboardList, FileText, Layers, NotebookPen, Video, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { type CourseOverview, isApiError } from "@scholau/api";
import { useCourseOverview, useEnrollCourse } from "@scholau/api/react";
import { COPY } from "@scholau/core";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, InlineError, LoadingState } from "@/components/ui/states";
import pastPapers from "@/data/past-papers.json";

function BackToStudy() {
  return (
    <Link href="/study" className="mb-4 inline-flex min-h-11 items-center gap-1 font-semibold text-brand-primary hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> Study
    </Link>
  );
}

export default function CourseOverviewPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const router = useRouter();
  const overview = useCourseOverview(offeringId);
  const enroll = useEnrollCourse();

  useEffect(() => {
    const resolved = overview.data?.offering_id;
    if (resolved && resolved !== offeringId) {
      router.replace(`/study/courses/${resolved}`);
    }
  }, [overview.data?.offering_id, offeringId, router]);

  if (overview.data && overview.data.offering_id !== offeringId) {
    return (
      <>
        <BackToStudy />
        <LoadingState variant="course" label="Opening your courseâ€¦" />
      </>
    );
  }

  if (overview.data) return <Overview data={overview.data} />;

  if (overview.isError) {
    if (isApiError(overview.error, "NOT_ENROLLED")) {
      return (
        <>
          <BackToStudy />
          <EmptyState
            title="Enroll to open this course"
            description="You need to be enrolled to see lessons, assessments and your progress."
            action={
              <div className="flex flex-col items-center gap-2">
                <Button
                  loading={enroll.isPending}
                  onClick={() =>
                    enroll.mutate({ offeringId }, { onSuccess: () => void overview.refetch() })
                  }
                >
                  Enroll in this course
                </Button>
                <InlineError error={enroll.error} />
              </div>
            }
          />
        </>
      );
    }
    if (isApiError(overview.error, "CONTENT_UNAVAILABLE")) {
      return (
        <>
          <BackToStudy />
          <EmptyState
            title={COPY.empty.contentRemoved}
            description="This course isn't available right now. Please check back later."
            action={
              <Button asChild>
                <Link href="/study">Back to Study</Link>
              </Button>
            }
          />
        </>
      );
    }
    return (
      <>
        <BackToStudy />
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      </>
    );
  }

  return (
    <>
      <BackToStudy />
      <LoadingState variant="course" label="Loading courseâ€¦" />
    </>
  );
}

function Overview({ data }: { data: CourseOverview }) {
  const lessonCount = data.modules.reduce((total, module) => total + module.lessons.length, 0);
  const pastQuestionCount = pastPapers
    .filter(paper => paper.courseCode.toLowerCase() === data.course.code.toLowerCase())
    .reduce((total, paper) => total + paper.questions.length, 0);
  const cards = [
    { label: "Course Outline", count: lessonCount, icon: FileText, href: `/study/courses/${data.offering_id}/outline`, tone: "violet" },
    { label: "Course Material", count: null, icon: BookOpen, href: `/study/courses/${data.offering_id}/materials`, tone: "teal" },
    { label: "Past Questions", count: pastQuestionCount, icon: ClipboardList, href: `/study/courses/${data.offering_id}/past-questions`, tone: "pink" },
    { label: "Assignment", count: null, icon: ClipboardCheck, href: "#assignments", tone: "orange" },
    { label: "Note Taker", count: null, icon: NotebookPen, href: `/study/courses/${data.offering_id}/notes`, tone: "violet" },
    { label: "Assessments", count: data.assessments.length, icon: ClipboardList, href: `/study/courses/${data.offering_id}/assessments`, tone: "violet" },
    { label: "YouTube Videos", count: null, icon: Video, href: `/study/courses/${data.offering_id}/videos`, tone: "red" },
    { label: "Flashcards", count: lessonCount, icon: Layers, href: `/study/courses/${data.offering_id}/flashcards`, tone: "teal" },
  ];

  return (
    <div className="course-hub">
      <header className="course-hub-hero">
        <Link href="/study" aria-label="Back to Study" className="course-hub-back"><ArrowLeft size={22}/></Link>
        <div className="course-hub-title"><h1>{data.course.title}</h1><p>{data.course.code}{data.unit_count != null ? ` · ${data.unit_count} units` : ""}</p></div>
      </header>
      <section className="course-hub-about"><details><summary>{data.course.description || "Course information and learning materials for this course."}</summary></details></section>
      <nav className="course-hub-grid" aria-label="Course sections">
        {cards.map(({ label, count, icon: Icon, href, tone }) => <Link key={label} href={href} className="course-hub-tile" data-tone={tone}><span className="course-hub-tile-icon"><Icon size={20}/></span><strong>{label}</strong>{count != null && <span className="course-hub-tile-count">{count}</span>}</Link>)}
      </nav>
    </div>
  );
}
