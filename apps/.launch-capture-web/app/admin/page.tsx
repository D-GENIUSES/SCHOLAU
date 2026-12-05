"use client";
import Link from "next/link";
import { AdminPageHeader, AdminErrorState } from "@/components/admin/shared";
import { useEditorialContext } from "@/components/admin/editorial-data";
import { LoadingState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
export default function AdminOverviewPage() {
  const query = useEditorialContext();
  const c = query.data?.counts;
  const tasks = c
    ? [
        {
          label: "Assigned to me",
          count: c.assigned,
          href: "/admin/review?status=draft&assignee=me",
        },
        {
          label: "Unassigned drafts",
          count: c.unassigned,
          href: "/admin/review?status=draft&assignee=unassigned",
        },
        {
          label: "Changes requested",
          count: c.changes_requested,
          href: "/admin/review?status=draft&review=changes_requested",
        },
        { label: "Open reports", count: c.reports, href: "/admin/reports" },
        {
          label: "Lecturer applications",
          count: c.lecturers,
          href: "/admin/lecturer-applications",
        },
      ]
    : [];
  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Your editorial work and daily operations."
        actions={
          <Button asChild>
            <Link href="/admin/courses">Open courses</Link>
          </Button>
        }
      />
      {query.isPending ? (
        <LoadingState label="Loading dashboard…" />
      ) : query.isError ? (
        <AdminErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="admin-stack">
          <section className="admin-panel">
            <h2>Attention needed</h2>
            <ul className="admin-attention">
              {tasks.map((t) => (
                <li key={t.href}>
                  <Link href={t.href}>
                    <span>{t.label}</span>
                    <strong
                      className={
                        t.count ? "text-brand-primary" : "text-ink-muted"
                      }
                    >
                      {t.count}
                    </strong>
                    <span aria-hidden>→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section aria-label="Platform summary" className="admin-metrics">
            {[
              ["Users", c!.users, "/admin/users"],
              ["Drafts", c!.drafts, "/admin/review?status=draft"],
              [
                "Published content",
                c!.published,
                "/admin/review?status=published",
              ],
              ["Courses", query.data?.courses.length ?? 0, "/admin/courses"],
            ].map(([label, value, href]) => (
              <Link href={String(href)} key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </Link>
            ))}
          </section>
          <section className="admin-panel admin-stack">
            <h2>Content workflow</h2>
            <p className="text-sm text-ink-muted">
              Import sources → Correct drafts → Review and approve → Publish.
            </p>
            <div className="admin-link-list">
              <Link href="/admin/import">Import content</Link>
              <Link href="/admin/review?status=draft">Review queue</Link>
              <Link href="/admin/publish-readiness">Check readiness</Link>
              <Link href="/admin/audit">Audit log</Link>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
