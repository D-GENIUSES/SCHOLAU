import { Suspense } from "react";
import { AdminImports } from "@/components/admin/admin-imports";
import { LoadingState } from "@/components/ui/states";
export default function ImportsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading imports…" />}>
      <AdminImports />
    </Suspense>
  );
}
