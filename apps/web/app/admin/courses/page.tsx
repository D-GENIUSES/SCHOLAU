import { Suspense } from "react";
import { AdminCourses } from "@/components/admin/admin-courses";
import { LoadingState } from "@/components/ui/states";
export default function CoursesPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading courses…" />}>
      <AdminCourses />
    </Suspense>
  );
}
