import { Suspense } from "react";
import { PastQuestionBank } from "@/components/admin/past-question-bank";
export default function Page() {
  return <Suspense fallback={<p role="status">Loading question bank…</p>}><PastQuestionBank /></Suspense>;
}
