"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminPageHeader } from "./shared";
import { NativeSelect } from "@/components/ui/input";
import { useEditorialContext } from "./editorial-data";
import { MaterialUploadPage } from "@/components/materials/material-upload-page";
import ContentImportTool from "./content-import-tool";
export function AdminImports() {
  const p = useSearchParams();
  const router = useRouter();
  const context = useEditorialContext();
  const course = p.get("course") ?? "";
  const structured = p.get("method") === "structured";
  return (
    <div className="admin-stack">
      <AdminPageHeader
        title="Imports"
        description="Upload sources or import structured content. All content is saved as drafts for review."
      />
      <label className="max-w-md">
        Course context
        <NativeSelect
          value={course}
          onChange={(e) => {
            const q = new URLSearchParams(p.toString());
            q.set("course", e.target.value);
            router.push("/admin/import?" + q.toString());
          }}
        >
          <option value="">Choose a course</option>
          {context.data?.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.title}
            </option>
          ))}
        </NativeSelect>
      </label>
      <nav className="admin-tabs" aria-label="Import method">
        <Link
          aria-current={!structured ? "page" : undefined}
          href={`/admin/import?course=${course}`}
        >
          Source upload
        </Link>
        <Link
          aria-current={structured ? "page" : undefined}
          href={`/admin/import?course=${course}&method=structured`}
        >
          Lessons and questions
        </Link>
      </nav>
      {structured ? (
        <ContentImportTool />
      ) : (
        <MaterialUploadPage
          key={course}
          workspace="admin"
          backHref={
            course ? `/admin/courses?course=${course}` : "/admin/courses"
          }
          backLabel="Back to courses"
          initialCourseId={course}
        />
      )}
      <details className="admin-panel">
        <summary>Advanced import tools</summary>
        <div className="admin-link-list">
          <Link href={`/admin/content-sync?course=${course}`}>
            Validate and save a JSON course bundle
          </Link>
          <Link href={`/admin/reteach?course=${course}`}>
            Regenerate lessons from past uploads
          </Link>
        </div>
      </details>
      <Link
        className="text-sm text-brand-primary"
        href={`/admin/review?status=draft&course=${course}`}
      >
        Continue to review queue →
      </Link>
    </div>
  );
}
