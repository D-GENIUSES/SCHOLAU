import { Suspense } from "react";
import { EditorialReadiness } from "@/components/admin/editorial-readiness";
import { LoadingState } from "@/components/ui/states";
export default function PublishReadinessPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading quality checks…" />}>
      <EditorialReadiness />
    </Suspense>
  );
}
