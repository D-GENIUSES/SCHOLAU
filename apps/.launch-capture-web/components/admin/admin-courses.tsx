"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, LoadingState } from "@/components/ui/states";
import { AdminErrorState, AdminPageHeader } from "./shared";
import { EditorialQueue } from "./editorial-queue";
import { useEditorialContext } from "./editorial-data";
import { DataTable, type Column } from "./data-table";
import type { EditorialContext, EditorialType } from "@scholau/api";
type Course = EditorialContext["courses"][number];
const tabs = [
  "overview",
  "lessons",
  "questions",
  "assessments",
  "materials",
] as const;
export function AdminCourses() {
  const context = useEditorialContext();
  const params = useSearchParams();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const course = context.data?.courses.find(
    (c) => c.id === params.get("course"),
  );
  const tab = tabs.find((t) => t === params.get("section")) ?? "overview";
  const columns: Column<Course>[] = [
    {
      key: "course",
      header: "Course",
      cell: (c) => (
        <Link
          className="admin-content-link"
          href={`/admin/courses?course=${c.id}`}
        >
          <strong>{c.code}</strong>
          <span>{c.title}</span>
        </Link>
      ),
    },
    { key: "drafts", header: "Drafts", cell: (c) => c.drafts },
    { key: "approved", header: "Approved", cell: (c) => c.approved },
    {
      key: "changes",
      header: "Changes requested",
      cell: (c) => c.changes_requested,
    },
    { key: "published", header: "Published", cell: (c) => c.published },
  ];
  return (
    <>
      <AdminPageHeader
        title={course ? `${course.code} · ${course.title}` : "Courses"}
        description={
          course
            ? "Content, quality and publication in one workspace."
            : "Find a course and manage its learning content."
        }
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/offerings">Manage offerings</Link>
          </Button>
        }
      />
      {context.isPending ? (
        <LoadingState label="Loading courses…" />
      ) : context.isError ? (
        <AdminErrorState
          error={context.error}
          onRetry={() => void context.refetch()}
        />
      ) : course ? (
        <div className="admin-stack">
          <Link className="text-sm text-brand-primary" href="/admin/courses">
            ← All courses
          </Link>
          <nav className="admin-tabs" aria-label="Course workspace">
            {tabs.map((t) => (
              <Link
                key={t}
                aria-current={tab === t ? "page" : undefined}
                href={`/admin/courses?course=${course.id}&section=${t}`}
              >
                {t[0]!.toUpperCase() + t.slice(1)}
              </Link>
            ))}
          </nav>
          {tab === "overview" ? (
            <>
              <div className="admin-metrics">
                {[
                  ["Drafts", course.drafts],
                  ["Approved", course.approved],
                  ["Changes requested", course.changes_requested],
                  ["Published", course.published],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <section className="admin-panel admin-stack">
                <h2>Next steps</h2>
                <div className="admin-link-list">
                  <Link href={`/admin/review?course=${course.id}&status=draft`}>
                    Review course drafts
                  </Link>
                  <Link href={`/admin/import?course=${course.id}`}>
                    Upload or import content
                  </Link>
                  <Link href={`/admin/publish-readiness?course=${course.id}`}>
                    Check publication readiness
                  </Link>
                  <Link href="/admin/submissions">
                    Review student submissions
                  </Link>
                  <Link href="/admin/course-requests">Course requests</Link>
                  <Link href="/admin/challenges">Course challenges</Link>
                </div>
              </section>
            </>
          ) : tab === "materials" ? (
            <section className="admin-panel admin-stack">
              <h2>Course sources and materials</h2>
              <p className="text-sm text-ink-muted">
                Upload sources, validate imports, and review generated drafts
                before publishing.
              </p>
              <div className="admin-link-list">
                <Link href={`/admin/import?course=${course.id}`}>
                  Upload source materials
                </Link>
                <Link
                  href={`/admin/import?course=${course.id}&method=structured`}
                >
                  Import lessons or questions
                </Link>
                <Link href={`/admin/content-sync?course=${course.id}`}>
                  Advanced course bundles
                </Link>
                <Link href={`/admin/reteach?course=${course.id}`}>
                  Regenerate past uploads
                </Link>
              </div>
            </section>
          ) : (
            <EditorialQueue
              courseId={course.id}
              type={
                (
                  {
                    lessons: "lesson_version",
                    questions: "question_version",
                    assessments: "assessment_version",
                  } as Record<string, EditorialType>
                )[tab]
              }
            />
          )}
        </div>
      ) : (
        <div className="admin-stack">
          <label className="admin-search">
            Search courses
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Course code or title"
            />
          </label>
          {params.get("course") ? (
            <p role="status" className="text-warning text-sm">
              That course was not found. Choose a course below.
            </p>
          ) : null}
          {context.data?.courses.length ? (
            <DataTable
              caption="Courses"
              rows={context.data.courses.filter((c) =>
                `${c.code} ${c.title}`
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )}
              columns={columns}
              rowKey={(c) => c.id}
            />
          ) : (
            <EmptyState
              title="No courses yet"
              description="Create a course offering to begin."
              action={
                <Button onClick={() => router.push("/admin/offerings")}>
                  Manage offerings
                </Button>
              }
            />
          )}
        </div>
      )}
    </>
  );
}
