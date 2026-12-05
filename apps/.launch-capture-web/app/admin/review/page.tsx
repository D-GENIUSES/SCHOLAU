import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/shared";
import { EditorialQueue } from "@/components/admin/editorial-queue";
import { LoadingState } from "@/components/ui/states";
export default function AdminReviewPage() {
  return (
    <>
      <AdminPageHeader
        title="Review queue"
        description="Find drafts, assign reviews, and publish approved revisions."
      />
      <Suspense fallback={<LoadingState label="Loading review queue…" />}>
        <EditorialQueue />
      </Suspense>
    </>
  );
}
