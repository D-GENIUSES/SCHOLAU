import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EditorialPreview } from "@/components/admin/editorial-preview";
export default function AdminPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <Suspense>
      <EditorialPreview />
    </Suspense>
  );
}
