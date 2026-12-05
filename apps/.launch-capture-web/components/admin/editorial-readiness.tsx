"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useScholauApi } from "@scholau/api/react";
import { NativeSelect } from "@/components/ui/input";
import { LoadingState, EmptyState } from "@/components/ui/states";
import { AdminPageHeader, AdminErrorState } from "./shared";
import { editorialKey, useEditorialContext } from "./editorial-data";
export function EditorialReadiness() {
  const api = useScholauApi();
  const p = useSearchParams();
  const router = useRouter();
  const context = useEditorialContext();
  const course = p.get("course") ?? "";
  const query = useQuery({
    queryKey: [...editorialKey, "readiness", course],
    queryFn: () => api.admin.editorialReadiness(course),
    enabled: !!course,
  });
  return (
    <div className="admin-stack">
      <AdminPageHeader
        title="Quality checks"
        description="Check source flags, worked examples, checkpoints and reviewed questions before publication."
      />
      <label className="admin-search max-w-xl">
        Course
        <NativeSelect
          value={course}
          onChange={(e) =>
            router.push("/admin/publish-readiness?course=" + e.target.value)
          }
        >
          <option value="">Choose a course</option>
          {context.data?.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.title}
            </option>
          ))}
        </NativeSelect>
      </label>
      {context.isError ? (
        <AdminErrorState
          error={context.error}
          onRetry={() => void context.refetch()}
        />
      ) : null}
      {!course ? (
        <p className="text-sm text-ink-muted">
          Select a course to inspect its content.
        </p>
      ) : query.isPending ? (
        <LoadingState label="Checking readiness…" />
      ) : query.isError ? (
        <AdminErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length ? (
        <>
          <p role="status" className="text-sm">
            {query.data.items.filter((i) => i.ready).length} of{" "}
            {query.data.items.length} lessons pass the editorial checks.
          </p>
          <ul className="admin-stack">
            {query.data.items.map((i) => (
              <li className="admin-panel" key={i.version_id}>
                <div className="flex justify-between gap-3">
                  <h2>{i.title}</h2>
                  <strong className={i.ready ? "text-success" : "text-warning"}>
                    {i.ready ? "Ready" : "Needs attention"}
                  </strong>
                </div>
                <p className="text-xs text-ink-muted">
                  {i.status} · {i.questions} reviewed questions
                </p>
                <ul className="my-3 list-disc pl-4 text-sm">
                  {i.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
                <Link
                  className="text-sm text-brand-primary"
                  href={`/admin/review?course=${course}&status=${i.status}&selected=${i.version_id}&entity=lesson_version`}
                >
                  Open lesson review →
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState
          title="No topic content to check"
          description="This course needs an offering and lesson content before readiness can be inspected."
        />
      )}
      <p className="text-xs text-ink-muted">
        These quality checks support editorial review. Approval and publication
        validation are still required.
      </p>
    </div>
  );
}
