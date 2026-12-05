"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  newRequestKey,
  type EditorialBulkResult,
  type EditorialFilters,
  type EditorialRow,
  type EditorialType,
} from "@scholau/api";
import { useScholauApi } from "@scholau/api/react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/misc";
import { LoadingState, EmptyState } from "@/components/ui/states";
import { DataTable, type Column } from "./data-table";
import { AdminErrorState, MutationError, StatusBadge } from "./shared";
import {
  editorialKey,
  readEditorialFilters,
  reviewLabels,
  typeLabels,
  useEditorialContext,
  useEditorialList,
} from "./editorial-data";
import { EditorialItemPanel } from "./editorial-item-panel";

export function EditorialQueue({
  courseId,
  type,
}: {
  courseId?: string;
  type?: EditorialType;
}) {
  const params = useSearchParams();
  const filters = {
    ...readEditorialFilters(new URLSearchParams(params.toString())),
    ...(courseId ? { course: courseId } : {}),
    ...(type ? { type } : {}),
  };
  return (
    <Queue
      key={JSON.stringify(filters)}
      filters={filters}
      fixedCourse={!!courseId}
      fixedType={!!type}
    />
  );
}
function Queue({
  filters,
  fixedCourse,
  fixedType,
}: {
  filters: EditorialFilters;
  fixedCourse: boolean;
  fixedType: boolean;
}) {
  const api = useScholauApi();
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = useEditorialList(filters);
  const context = useEditorialContext();
  const [search, setSearch] = useState(filters.q ?? "");
  const [selected, setSelected] = useState<EditorialRow[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [results, setResults] = useState<EditorialBulkResult | null>(null);
  const [resultTitles, setResultTitles] = useState<Record<string, string>>({});
  const [viewName, setViewName] = useState("");
  const [viewId, setViewId] = useState("");
  const request = useRef<{ fingerprint: string; key: string } | null>(null);
  const change = (patch: Record<string, string | number>) => {
    const p = new URLSearchParams(params.toString());
    p.delete("selected");
    p.delete("entity");
    p.delete("tab");
    Object.entries(patch).forEach(([k, v]) => {
      if (String(v)) p.set(k, String(v));
      else p.delete(k);
    });
    if (!("page" in patch)) p.delete("page");
    router.push(pathname + "?" + p.toString(), { scroll: false });
  };
  const open = (row: EditorialRow) => {
    const p = new URLSearchParams(params.toString());
    p.set("selected", row.id);
    p.set("entity", row.entity_type);
    router.push(pathname + "?" + p.toString(), { scroll: false });
  };
  const close = () => {
    const p = new URLSearchParams(params.toString());
    p.delete("selected");
    p.delete("entity");
    router.push(pathname + "?" + p.toString(), { scroll: false });
  };
  const saveView = useMutation({
    mutationFn: (remove: boolean) =>
      api.admin.savedView({
        id: viewId || undefined,
        name: viewName,
        filters,
        remove,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: editorialKey });
      setViewId("");
      setViewName("");
    },
  });
  const bulk = useMutation({
    onMutate: () =>
      setResultTitles(Object.fromEntries(selected.map((r) => [r.id, r.title]))),
    mutationFn: () => {
      const items = selected.map((r) => ({ id: r.id, revision: r.revision }));
      const fingerprint = JSON.stringify(items);
      if (request.current?.fingerprint !== fingerprint)
        request.current = { fingerprint, key: newRequestKey() };
      return api.admin.editorialBulkPublish({
        type: selected[0]!.entity_type,
        items,
        requestKey: request.current.key,
      });
    },
    onSuccess: (r) => {
      setConfirm(false);
      setResults(r);
      setSelected((old) =>
        old.filter((row) => r.items.some((i) => i.id === row.id && !i.success)),
      );
      request.current = null;
      void qc.invalidateQueries({ queryKey: editorialKey });
    },
  });
  const columns: Column<EditorialRow>[] = [
    {
      key: "title",
      header: "Content",
      cell: (r) => (
        <button className="admin-content-link" onClick={() => open(r)}>
          <strong>{r.title}</strong>
          <span>
            {r.course_code} · {typeLabels[r.entity_type]} · v{r.version}
          </span>
        </button>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={r.status} />
          {r.status === "draft" ? (
            <Badge
              tone={
                r.review_state === "approved"
                  ? "success"
                  : r.review_state === "changes_requested"
                    ? "warning"
                    : "neutral"
              }
            >
              {reviewLabels[r.review_state ?? "not_reviewed"]}
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "assignee",
      header: "Assigned to",
      cell: (r) => r.assignee ?? "Unassigned",
    },
    {
      key: "actions",
      header: "Select",
      action: true,
      cell: (r) =>
        r.status === "draft" && r.review_state === "approved" ? (
          <label className="admin-row-select">
            <input
              type="checkbox"
              aria-label={`Select ${r.title}`}
              checked={selected.some((i) => i.id === r.id)}
              disabled={
                bulk.isPending ||
                (!selected.some((i) => i.id === r.id) &&
                  selected.length > 0 &&
                  selected[0]!.entity_type !== r.entity_type)
              }
              onChange={(e) =>
                setSelected((old) =>
                  e.target.checked
                    ? [...old, r]
                    : old.filter((i) => i.id !== r.id),
                )
              }
            />
            <span>Select</span>
          </label>
        ) : (
          <Button variant="ghost" onClick={() => open(r)}>
            Open
          </Button>
        ),
    },
  ];
  const selectedType = params.get("entity") as EditorialType | null;
  return (
    <div className="admin-stack">
      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          change({ q: search });
        }}
      >
        <label className="admin-search">
          Search content
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Title, prompt or course code"
            maxLength={200}
          />
        </label>
        {!fixedCourse ? (
          <label>
            Course
            <NativeSelect
              aria-label="Filter course"
              value={filters.course}
              onChange={(e) => change({ course: e.target.value })}
            >
              <option value="">All courses</option>
              {context.data?.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </NativeSelect>
          </label>
        ) : null}
        {!fixedType ? (
          <label>
            Type
            <NativeSelect
              value={filters.type}
              onChange={(e) => change({ type: e.target.value })}
            >
              <option value="">All types</option>
              {Object.entries(typeLabels).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </label>
        ) : null}
        <label>
          Publication
          <NativeSelect
            value={filters.status}
            onChange={(e) => change({ status: e.target.value })}
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="retired">Retired</option>
            <option value="all">All statuses</option>
          </NativeSelect>
        </label>
        <label>
          Review
          <NativeSelect
            value={filters.review}
            onChange={(e) => change({ review: e.target.value })}
          >
            <option value="">All reviews</option>
            {Object.entries(reviewLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Assignee
          <NativeSelect
            value={filters.assignee}
            onChange={(e) => change({ assignee: e.target.value })}
          >
            <option value="">Anyone</option>
            <option value="me">Assigned to me</option>
            <option value="unassigned">Unassigned</option>
            {context.data?.reviewers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button variant="outline" type="submit">
          Search
        </Button>
        <Button
          variant="ghost"
          type="button"
          onClick={() => {
            setSearch("");
            change({
              q: "",
              status: "draft",
              review: "",
              assignee: "",
              ...(!fixedCourse ? { course: "" } : {}),
              ...(!fixedType ? { type: "" } : {}),
            });
          }}
        >
          Clear filters
        </Button>
      </form>
      <details className="admin-saved-views">
        <summary>Saved views</summary>
        <div className="admin-saved-view-form">
          <label>
            Your views
            <NativeSelect
              value={viewId}
              onChange={(e) => {
                const v = context.data?.views.find(
                  (v) => v.id === e.target.value,
                );
                setViewId(e.target.value);
                setViewName(v?.name ?? "");
              }}
            >
              <option value="">New view</option>
              {context.data?.views.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            View name
            <Input
              value={viewName}
              maxLength={80}
              onChange={(e) => setViewName(e.target.value)}
            />
          </label>
          <Button
            variant="outline"
            disabled={!viewName.trim() || saveView.isPending}
            onClick={() => saveView.mutate(false)}
          >
            {viewId ? "Update view" : "Save view"}
          </Button>
          {viewId ? (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  const v = context.data?.views.find((v) => v.id === viewId);
                  if (v)
                    change({ ...v.filters, page: 0 } as Record<
                      string,
                      string | number
                    >);
                }}
              >
                Apply
              </Button>
              <Button
                variant="danger-outline"
                disabled={saveView.isPending}
                onClick={() => saveView.mutate(true)}
              >
                Delete view
              </Button>
            </>
          ) : null}
        </div>
        <MutationError error={saveView.error} />
      </details>
      {query.isPending ? (
        <LoadingState label="Loading content…" />
      ) : query.isError ? (
        <AdminErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length ? (
        <>
          <p className="text-xs text-ink-muted">
            {query.data.total} results · Page {(filters.page ?? 0) + 1}
          </p>
          <DataTable
            caption="Editorial content"
            rows={query.data.items}
            columns={columns}
            rowKey={(r) => r.id}
          />
          <div className="admin-pagination">
            <Button
              variant="outline"
              disabled={!filters.page}
              onClick={() => change({ page: (filters.page ?? 0) - 1 })}
            >
              Previous
            </Button>
            <span>
              {Math.min((filters.page ?? 0) * 25 + 1, query.data.total)}–
              {Math.min(((filters.page ?? 0) + 1) * 25, query.data.total)} of{" "}
              {query.data.total}
            </span>
            <Button
              variant="outline"
              disabled={((filters.page ?? 0) + 1) * 25 >= query.data.total}
              onClick={() => change({ page: (filters.page ?? 0) + 1 })}
            >
              Next
            </Button>
          </div>
        </>
      ) : (
        <EmptyState
          title="No content matches"
          description="Try another course, status or search."
        />
      )}
      {selected.length ? (
        <div
          className="admin-selection-bar"
          role="region"
          aria-label="Selected drafts"
        >
          <span>
            {selected.length} approved{" "}
            {typeLabels[selected[0]!.entity_type].toLowerCase()} selected
          </span>
          <Button loading={bulk.isPending} onClick={() => setConfirm(true)}>
            {results ? "Retry selected failures" : "Publish selected"}
          </Button>
          <Button
            variant="ghost"
            disabled={bulk.isPending}
            onClick={() => {
              setSelected([]);
              setResults(null);
            }}
          >
            Clear selection
          </Button>
        </div>
      ) : null}
      {results ? (
        <section aria-label="Publication results" className="admin-panel">
          <h2>Publication results</h2>
          <ul>
            {results.items.map((r) => (
              <li
                key={r.id}
                className={r.success ? "text-success" : "text-danger"}
              >
                {resultTitles[r.id] ?? r.id}:{" "}
                {r.success ? "Published" : r.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <MutationError error={bulk.error} />
      {confirm ? (
        <ConfirmDialog
          open
          onOpenChange={(v) => {
            if (!v && !bulk.isPending) setConfirm(false);
          }}
          title={`Publish ${selected.length} drafts?`}
          description="Only these selected revisions will be published. Each item is validated separately; failed items remain drafts. Published versions cannot be edited."
          confirmLabel="Publish selected"
          loading={bulk.isPending}
          onConfirm={() => bulk.mutate()}
        >
          <ul className="max-h-52 overflow-y-auto text-sm">
            {selected.map((r) => (
              <li key={r.id}>
                {r.title} · v{r.version}
              </li>
            ))}
          </ul>
          <MutationError error={bulk.error} />
        </ConfirmDialog>
      ) : null}
      {params.get("selected") && selectedType && selectedType in typeLabels ? (
        <EditorialItemPanel
          type={selectedType}
          id={params.get("selected")!}
          onClose={close}
          onOpen={(id) =>
            open({ id, entity_type: selectedType } as EditorialRow)
          }
        />
      ) : null}
      <p className="text-xs text-ink-muted">
        Need new drafts?{" "}
        <Link
          className="text-brand-primary underline"
          href={
            filters.course
              ? `/admin/import?course=${filters.course}`
              : "/admin/import"
          }
        >
          Open imports
        </Link>
      </p>
    </div>
  );
}
