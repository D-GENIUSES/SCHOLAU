import { Suspense } from "react";
import { isApiError } from "@scholau/api";
import { getSessionApi } from "@/lib/session";
import { LoadingState } from "@/components/ui/states";
import { AssessmentsRoute } from "./assessments-route";

type PageProps = {
  params: Promise<{ offeringId: string }>;
};

export default async function CourseAssessmentsPage({ params }: PageProps) {
  const { offeringId } = await params;
  const api = await getSessionApi();
  // Both reads are independently authorized by the API. A slow overview must
  // not delay starting the quiz list, and either read may fail independently.
  const [overview, quizzes] = await Promise.allSettled([
    api.getCourseOverview(offeringId),
    api.listCourseQuizzes(offeringId, 0),
  ]);
  const initialOverview = overview.status === "fulfilled" ? overview.value : undefined;
  const initialQuizList = quizzes.status === "fulfilled" ? quizzes.value : undefined;
  const quizListError = quizzes.status === "rejected"
    ? isApiError(quizzes.reason) ? `${quizzes.reason.code}:${quizzes.reason.message}` : String(quizzes.reason)
    : undefined;

  return (
    <Suspense fallback={<LoadingState variant="assessment" label="Loading assessments…" />}>
      <AssessmentsRoute
        initialOverview={initialOverview}
        initialQuizList={initialQuizList}
        quizListError={quizListError}
      />
    </Suspense>
  );
}
