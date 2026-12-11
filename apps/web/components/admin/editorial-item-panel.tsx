"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  newRequestKey,
  type EditorialAction,
  type EditorialDetail,
  type EditorialDocument,
  type EditorialType,
} from "@scholau/api";
import { useScholauApi } from "@scholau/api/react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { LoadingState } from "@/components/ui/states";
import { BlockPreview } from "./block-preview";
import {
  AdminErrorState,
  MutationError,
  StatusBadge,
  humanize,
} from "./shared";
import {
  editorialKey,
  reviewLabels,
  useEditorialContext,
  useEditorialItem,
  useEditorialList,
} from "./editorial-data";

type Json = null | string | number | boolean | Json[] | { [key: string]: Json };
const defaults: Record<string, Json> = {
  heading: { type: "heading", text: "", level: 2 },
  paragraph: { type: "paragraph", text: "" },
  list: { type: "list", items: [""] },
  callout: { type: "callout", tone: "info", text: "" },
  equation: { type: "equation", expression: "" },
  worked_example: {
    type: "worked_example",
    title: "",
    problem: "",
    steps: [{ calculation: "", explanation: "" }],
    answer: "",
  },
  checkpoint: {
    type: "checkpoint",
    question: "",
    options: ["", ""],
    correct_index: 0,
    explanation: "",
  },
  code: { type: "code", code: "", language: "" },
  image: { type: "image", path: "", alt: "" },
};
/** Edits structured block fields without changing imported field shapes. */
function ObjectEditor({
  value,
  onChange,
  label,
}: {
  value: Json;
  onChange: (v: Json) => void;
  label: string;
}) {
  if (Array.isArray(value))
    return (
      <div className="admin-stack">
        <span className="text-xs font-semibold">{label}</span>
        {value.map((v, i) => (
          <div className="admin-edit-entry" key={i}>
            <ObjectEditor
              label={`${label} ${i + 1}`}
              value={v}
              onChange={(next) =>
                onChange(value.map((old, j) => (j === i ? next : old)))
              }
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={i === 0}
                onClick={() => {
                  const a = [...value];
                  [a[i - 1], a[i]] = [a[i]!, a[i - 1]!];
                  onChange(a);
                }}
              >
                Move up
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={i === value.length - 1}
                onClick={() => {
                  const a = [...value];
                  [a[i], a[i + 1]] = [a[i + 1]!, a[i]!];
                  onChange(a);
                }}
              >
                Move down
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const template = value[0];
            const blank = (v: Json): Json =>
              typeof v === "string"
                ? ""
                : Array.isArray(v)
                  ? v.map(blank)
                  : v && typeof v === "object"
                    ? Object.fromEntries(
                        Object.entries(v).map(([k, x]) => [
                          k,
                          k === "type" || k === "tag" ? x : blank(x),
                        ]),
                      )
                    : v;
            onChange([
              ...value,
              template === undefined
                ? label === "Flashcards"
                  ? { front: "", back: "" }
                  : label === "Gaps"
                    ? { accepted_answers: [""] }
                    : label === "Steps"
                      ? { calculation: "", explanation: "" }
                      : ""
                : blank(template),
            ]);
          }}
        >
          Add {label.toLowerCase().replace(/s$/, "")}
        </Button>
      </div>
    );
  if (value && typeof value === "object")
    return (
      <div className="admin-stack">
        {Object.entries(value)
          .filter(([k]) => k !== "type")
          .map(([k, v]) => (
            <ObjectEditor
              key={k}
              label={humanize(k)}
              value={v}
              onChange={(next) => onChange({ ...value, [k]: next })}
            />
          ))}
      </div>
    );
  if (typeof value === "boolean")
    return (
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
        />
        {label}
      </label>
    );
  return (
    <label>
      {label}
      {typeof value === "number" ? (
        <Input
          type="number"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      ) : (
        <Textarea
          rows={2}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
function QuestionPicker({
  courseId,
  kind,
  ids,
  onChange,
}: {
  courseId: string;
  kind: string;
  ids: string[];
  onChange: (v: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const choices = useEditorialList({
    course: courseId,
    type: "question_version",
    status: "published",
    usage: kind,
    q,
    page,
    limit: 25,
  });
  return (
    <div className="admin-stack">
      <label>
        Find published questions
        <Input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
        />
      </label>
      <p className="text-xs text-ink-muted">
        {ids.length} selected. Publication checks the course, learning pool and{" "}
        {kind} usage.
      </p>
      <div className="admin-question-choices">
        {choices.data?.items.map((r) => (
          <label key={r.id}>
            <input
              type="checkbox"
              checked={ids.includes(r.id)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...ids, r.id]
                    : ids.filter((id) => id !== r.id),
                )
              }
            />
            <span>{r.title}</span>
          </label>
        ))}
      </div>
      {choices.isPending ? (
        <LoadingState label="Loading questions…" />
      ) : choices.isError ? (
        <AdminErrorState
          error={choices.error}
          onRetry={() => void choices.refetch()}
        />
      ) : null}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Previous questions
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={(page + 1) * 25 >= (choices.data?.total ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          More questions
        </Button>
      </div>
      {ids.length ? (
        <details>
          <summary>Selected question IDs ({ids.length})</summary>
          {ids.map((id) => (
            <div
              key={id}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span>{id}</span>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onChange(ids.filter((v) => v !== id))}
              >
                Remove
              </Button>
            </div>
          ))}
        </details>
      ) : null}
    </div>
  );
}
function DraftEditor({
  detail,
  busy,
  onDirty,
  onSave,
}: {
  detail: EditorialDetail;
  busy: boolean;
  onDirty: (v: boolean) => void;
  onSave: (data: Record<string, unknown>) => void;
}) {
  const original = detail.document;
  const type = detail.item.entity_type;
  const [doc, setDoc] = useState<EditorialDocument>(original);
  const [correct, setCorrect] = useState(
    (original.options?.findIndex(
      (o) => o.id === original.answer?.correct_option_id,
    ) ?? -1) + 1,
  );
  const [preview, setPreview] = useState(false);
  const [blockType, setBlockType] = useState("paragraph");
  const update = (patch: Partial<EditorialDocument>) => {
    setDoc((v) => ({ ...v, ...patch }));
    setPreview(false);
    onDirty(true);
  };
  const payload = () =>
    type === "question_version"
      ? {
          prompt: doc.prompt,
          difficulty: doc.difficulty,
          usage: doc.usage,
          source_reference: doc.source_reference,
          options: doc.options,
          note_references: doc.note_references ?? [],
          correct_position: correct,
          explanation: doc.answer?.explanation ?? "",
          gap_answers: doc.answer?.gap_answers,
        }
      : type === "lesson_version"
        ? {
            title: doc.title,
            objective: doc.objective,
            estimated_minutes: doc.estimated_minutes,
            source_reference: doc.source_reference,
            blocks: doc.blocks,
            flashcards: doc.flashcards ?? [],
          }
        : {
            question_count: doc.question_count,
            duration_seconds: doc.duration_seconds,
            question_ids: doc.question_ids ?? [],
          };
  return (
    <form
      className="admin-stack"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(payload());
      }}
    >
      <fieldset disabled={busy} className="admin-stack">
        {type === "lesson_version" ? (
          <>
            <label>
              Title
              <Input
                required
                maxLength={200}
                value={doc.title ?? ""}
                onChange={(e) => update({ title: e.target.value })}
              />
            </label>
            <label>
              Objective
              <Textarea
                required
                maxLength={1000}
                value={doc.objective ?? ""}
                onChange={(e) => update({ objective: e.target.value })}
              />
            </label>
            <label>
              Estimated minutes
              <Input
                required
                type="number"
                min={1}
                value={doc.estimated_minutes ?? 1}
                onChange={(e) =>
                  update({ estimated_minutes: Number(e.target.value) })
                }
              />
            </label>
            <h3>Lesson content</h3>
            {doc.blocks?.map((block, i) => (
              <details className="admin-edit-entry" key={i}>
                <summary>
                  {i + 1}. {humanize(block.type)}
                </summary>
                <ObjectEditor
                  label="Block"
                  value={(block.type === "checkpoint" ? { ...block, option_explanations: Object.fromEntries(block.options.map((_, n) => [String(n), block.option_explanations?.[String(n)] ?? ""])) } : block) as unknown as Json}
                  onChange={(v) =>
                    update({
                      blocks: doc.blocks?.map((b, j) =>
                        j === i ? (v as unknown as typeof b) : b,
                      ),
                    })
                  }
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={!i}
                    onClick={() => {
                      const a = [...doc.blocks!];
                      [a[i - 1], a[i]] = [a[i]!, a[i - 1]!];
                      update({ blocks: a });
                    }}
                  >
                    Move up
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={i === doc.blocks!.length - 1}
                    onClick={() => {
                      const a = [...doc.blocks!];
                      [a[i], a[i + 1]] = [a[i + 1]!, a[i]!];
                      update({ blocks: a });
                    }}
                  >
                    Move down
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      update({ blocks: doc.blocks?.filter((_, j) => i !== j) })
                    }
                  >
                    Remove block
                  </Button>
                </div>
              </details>
            ))}
            <div className="flex gap-2">
              <label className="flex-1">
                New block
                <NativeSelect
                  value={blockType}
                  onChange={(e) => setBlockType(e.target.value)}
                >
                  {Object.keys(defaults).map((v) => (
                    <option key={v} value={v}>
                      {humanize(v)}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  update({
                    blocks: [
                      ...(doc.blocks ?? []),
                      structuredClone(
                        defaults[blockType],
                      ) as unknown as NonNullable<
                        EditorialDocument["blocks"]
                      >[number],
                    ],
                  })
                }
              >
                Add block
              </Button>
            </div>
            <details>
              <summary>Flashcards</summary>
              <ObjectEditor
                label="Flashcards"
                value={(doc.flashcards ?? []) as unknown as Json}
                onChange={(v) =>
                  update({
                    flashcards: v as unknown as EditorialDocument["flashcards"],
                  })
                }
              />
            </details>
          </>
        ) : null}
        {type === "question_version" ? (
          <>
            <label>
              Question prompt
              <Textarea
                required
                maxLength={2000}
                value={doc.prompt ?? ""}
                onChange={(e) => update({ prompt: e.target.value })}
              />
            </label>
            <label>
              Difficulty
              <NativeSelect
                value={doc.difficulty}
                onChange={(e) => update({ difficulty: e.target.value })}
              >
                {["beginner", "intermediate", "advanced"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </NativeSelect>
            </label>
            <fieldset>
              <legend>Usage</legend>
              <div className="flex flex-wrap gap-4">
                {["review", "practice", "mock", "battle"].map((v) => (
                  <label key={v} className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={doc.usage?.includes(v) ?? false}
                      onChange={(e) =>
                        update({
                          usage: e.target.checked
                            ? [...(doc.usage ?? []), v]
                            : doc.usage?.filter((x) => x !== v),
                        })
                      }
                    />
                    {humanize(v)}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-ink-muted">
              Answer format: {humanize(doc.answer_format)}
            </p>
            {doc.answer_format === "fill_in_gap" ? (
              <ObjectEditor
                label="Gaps"
                value={(doc.answer?.gap_answers as unknown as Json) ?? []}
                onChange={(v) =>
                  update({
                    answer: {
                      correct_option_id: null,
                      explanation: doc.answer?.explanation ?? "",
                      gap_answers: v as unknown as NonNullable<
                        EditorialDocument["answer"]
                      >["gap_answers"],
                    },
                  })
                }
              />
            ) : (
              <>
                {doc.options?.map((opt, i) => (
                  <div className="admin-edit-entry" key={opt.id}>
                    <label>
                      Option {opt.label}
                      <Textarea
                        required
                        maxLength={1000}
                        value={opt.body}
                        onChange={(e) =>
                          update({
                            options: doc.options?.map((o, j) =>
                              i === j ? { ...o, body: e.target.value } : o,
                            ),
                          })
                        }
                      />
                    </label>
                    <label className="flex gap-2">
                      <input
                        type="radio"
                        name="correct-answer"
                        checked={correct === i + 1}
                        onChange={() => {
                          setCorrect(i + 1);
                          setPreview(false);
                          onDirty(true);
                        }}
                      />
                      Correct answer
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={(doc.options?.length ?? 0) <= 2}
                      onClick={() => {
                        update({
                          options: doc.options?.filter((_, j) => j !== i),
                        });
                        setCorrect(
                          correct === i + 1
                            ? 0
                            : correct > i + 1
                              ? correct - 1
                              : correct,
                        );
                      }}
                    >
                      Remove option
                    </Button>
                    <label>Why this option is correct or incorrect<Textarea maxLength={4000} value={opt.explanation ?? ""} onChange={e => update({ options: doc.options?.map((o, j) => i === j ? { ...o, explanation: e.target.value } : o) })} /></label>
                    {doc.answer_format === "worked_solution" ? (
                      <ObjectEditor
                        label="Steps"
                        value={opt.steps}
                        onChange={(v) =>
                          update({
                            options: doc.options?.map((o, j) =>
                              i === j ? { ...o, steps: v as string[] } : o,
                            ),
                          })
                        }
                      />
                    ) : null}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  disabled={(doc.options?.length ?? 0) >= 6}
                  onClick={() =>
                    update({
                      options: [
                        ...(doc.options ?? []),
                        {
                          id: newRequestKey(),
                          label: String.fromCharCode(
                            65 + (doc.options?.length ?? 0),
                          ),
                          body: "",
                          position: (doc.options?.length ?? 0) + 1,
                          steps: [],
                        },
                      ],
                    })
                  }
                >
                  Add option
                </Button>
              </>
            )}
            <label>
              Explanation
              <Textarea
                required
                maxLength={4000}
                value={doc.answer?.explanation ?? ""}
                onChange={(e) =>
                  update({
                    answer: {
                      correct_option_id: doc.answer?.correct_option_id ?? null,
                      gap_answers: doc.answer?.gap_answers ?? null,
                      explanation: e.target.value,
                    },
                  })
                }
              />
            </label>
          </>
        ) : null}
        {type !== "assessment_version" ? (
          <label>
            Source reference
            <Textarea
              required
              value={doc.source_reference ?? ""}
              onChange={(e) => update({ source_reference: e.target.value })}
            />
          </label>
        ) : (
          <>
            <label>
              Question count
              <Input
                required
                min={1}
                type="number"
                value={doc.question_count ?? 1}
                onChange={(e) =>
                  update({ question_count: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Duration in seconds (optional except mock exams)
              <Input
                type="number"
                min={1}
                value={doc.duration_seconds ?? ""}
                onChange={(e) =>
                  update({
                    duration_seconds: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
              />
            </label>
            <QuestionPicker
              courseId={detail.item.course_id}
              kind={doc.kind ?? "review"}
              ids={doc.question_ids ?? []}
              onChange={(ids) => update({ question_ids: ids })}
            />
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Hide preview" : "Preview changes"}
          </Button>
          <Button type="submit" disabled={!preview} loading={busy}>
            Save draft
          </Button>
        </div>
        {preview ? (
          <section className="admin-preview" aria-label="Draft preview">
            <h3>Preview before saving</h3>
            {type === "lesson_version" ? (
              <>
                <h4>{doc.title}</h4>
                <p>{doc.objective}</p>
                <BlockPreview blocks={doc.blocks} />
              </>
            ) : type === "question_version" ? (
              <>
                <p>{doc.prompt}</p>
                <ul>
                  {doc.options?.map((o, i) => (
                    <li key={o.id}>
                      {o.label}. {o.body}
                      {i + 1 === correct ? " (correct)" : ""}
                    </li>
                  ))}
                </ul>
                <p>{doc.answer?.explanation}</p>
              </>
            ) : (
              <p>
                {doc.question_count} questions ·{" "}
                {doc.duration_seconds ?? "Untimed"} seconds ·{" "}
                {doc.question_ids?.length ?? 0} selected
              </p>
            )}
          </section>
        ) : null}
      </fieldset>
    </form>
  );
}

export function EditorialItemPanel({
  type,
  id,
  onClose,
  onOpen,
}: {
  type: EditorialType;
  id: string;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const api = useScholauApi();
  const qc = useQueryClient();
  const query = useEditorialItem(type, id);
  const context = useEditorialContext();
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [reloadAfterDiscard, setReloadAfterDiscard] = useState(false);
  const [returnFocus] = useState<HTMLElement | null>(() =>
    typeof document !== "undefined"
      ? (document.activeElement as HTMLElement)
      : null,
  );
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<"publish" | "clone" | "retire" | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const intent = useRef<{ fingerprint: string; key: string } | null>(null);
  const mutation = useMutation({
    mutationFn: async ({
      action,
      data,
    }: {
      action: EditorialAction | "retire";
      data: Record<string, unknown>;
    }) => {
      const detail = query.data!;
      const fingerprint = JSON.stringify({
        id,
        revision: detail.item.revision,
        action,
        data,
      });
      if (intent.current?.fingerprint !== fingerprint)
        intent.current = { fingerprint, key: newRequestKey() };
      if (action === "retire") {
        await api.admin.retire({
          entityType: type,
          id,
          reason: String(data.reason),
          requestKey: intent.current.key,
        });
        return api.admin.editorialItem(type, id);
      }
      return api.admin.editorialMutate({
        type,
        id,
        revision: detail.item.revision,
        action,
        data,
        requestKey: intent.current.key,
      });
    },
    onSuccess: (data, variables) => {
      intent.current = null;
      setConfirm(null);
      setNote("");
      setDirty(false);
      setMessage(
        variables.action === "save"
          ? "Draft saved. Review approval has been cleared."
          : "Change saved.",
      );
      qc.setQueryData([...editorialKey, "item", type, data.item.id], data);
      void qc.invalidateQueries({ queryKey: editorialKey });
      if (data.item.id !== id) onOpen(data.item.id);
    },
  });
  useEffect(() => {
    if (!dirty) return;
    const prevent = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);
  const close = () => {
    if (mutation.isPending) return;
    if (dirty) setDiscard(true);
    else onClose();
  };
  const detail = query.data;
  const act = (action: EditorialAction, data: Record<string, unknown> = {}) =>
    mutation.mutate({ action, data });
  return (
    <>
      <Dialog
        open
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        <DialogContent
          className="admin-editorial-panel"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnFocus?.isConnected) returnFocus.focus();
            else
              document
                .querySelector<HTMLElement>(".admin-content-link")
                ?.focus();
          }}
        >
          <DialogTitle>{detail?.item.title ?? "Content review"}</DialogTitle>
          <DialogDescription>
            Inspect the source, save corrections, then approve this revision
            before publication.
          </DialogDescription>
          {query.isPending ? (
            <LoadingState label="Loading content…" />
          ) : query.isError ? (
            <AdminErrorState
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          ) : detail ? (
            <div className="admin-stack">
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={detail.item.status} />
                <span className="text-xs">
                  Version {detail.item.version} · Revision{" "}
                  {detail.item.revision} · {reviewLabels[detail.review.state]}
                </span>
              </div>
              {message ? (
                <p role="status" className="text-sm text-success">
                  {message}
                </p>
              ) : null}
              <MutationError error={mutation.error} />
              {mutation.isError ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (dirty) {
                      setReloadAfterDiscard(true);
                      setDiscard(true);
                    } else void query.refetch();
                  }}
                >
                  Reload current revision
                </Button>
              ) : null}
              {detail.item.status === "draft" ? (
                <>
                  <DraftEditor
                    key={`${id}:${detail.item.revision}`}
                    detail={detail}
                    busy={mutation.isPending}
                    onDirty={setDirty}
                    onSave={(data) => act("save", data)}
                  />
                  <section className="admin-review-actions">
                    <h3>Editorial review</h3>
                    {dirty ? (
                      <p className="text-xs text-warning">
                        Save your draft before assigning, reviewing or
                        publishing.
                      </p>
                    ) : null}
                    <label>
                      Assigned administrator
                      <NativeSelect
                        disabled={dirty || mutation.isPending}
                        value={detail.review.assignee_id ?? ""}
                        onChange={(e) =>
                          act("assign", { assignee_id: e.target.value || null })
                        }
                      >
                        <option value="">Unassigned</option>
                        {context.data?.reviewers.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <label>
                      Review note
                      <Textarea
                        maxLength={4000}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="What needs attention, or what did you check?"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        disabled={dirty || mutation.isPending || !note.trim()}
                        onClick={() => act("note", { note })}
                      >
                        Add note
                      </Button>
                      <Button
                        variant="outline"
                        disabled={dirty || mutation.isPending || !note.trim()}
                        onClick={() => act("changes_requested", { note })}
                      >
                        Request changes
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={
                          dirty ||
                          mutation.isPending ||
                          detail.review.state === "approved"
                        }
                        onClick={() => act("approve", { note })}
                      >
                        Approve revision
                      </Button>
                      <Button
                        disabled={
                          dirty ||
                          mutation.isPending ||
                          detail.review.state !== "approved"
                        }
                        onClick={() => setConfirm("publish")}
                      >
                        Publish
                      </Button>
                    </div>
                  </section>
                </>
              ) : (
                <>
                  <section className="admin-preview">
                    <h3>Published content is immutable</h3>
                    {type === "lesson_version" ? (
                      <BlockPreview blocks={detail.document.blocks} />
                    ) : type === "question_version" ? (
                      <>
                        <p>{detail.document.prompt}</p>
                        <ul>
                          {detail.document.options?.map((o) => (
                            <li key={o.id}>
                              {o.label}. {o.body}
                              {o.id ===
                              detail.document.answer?.correct_option_id
                                ? " (correct)"
                                : ""}
                            </li>
                          ))}
                        </ul>
                        <p>{detail.document.answer?.explanation}</p>
                      </>
                    ) : (
                      <p>{detail.document.question_count} questions</p>
                    )}
                  </section>
                  <Button
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={() => setConfirm("clone")}
                  >
                    Create revised draft
                  </Button>
                </>
              )}
              {detail.document.source_reference ? (
                <section className="admin-stack">
                  <h3>Source reference</h3>
                  <p className="text-sm whitespace-pre-wrap">
                    {detail.document.source_reference}
                  </p>
                  {detail.document.source_reference.match(
                    /SHA-256 ([a-f0-9]{64})/i,
                  ) ? (
                    <a
                      className="text-sm text-brand-primary underline"
                      href={`/api/admin/course-material?courseId=${detail.item.course_id}&sha256=${detail.document.source_reference.match(/SHA-256 ([a-f0-9]{64})/i)![1]}`}
                    >
                      Download source material
                    </a>
                  ) : null}
                </section>
              ) : null}
              <section aria-label="Review notes" className="admin-stack">
                <h3>Review notes</h3>
                {detail.notes.length ? (
                  detail.notes.map((n) => (
                    <article className="admin-note" key={n.id}>
                      <p className="whitespace-pre-wrap">{n.body}</p>
                      <small>
                        {n.author} ·{" "}
                        {new Date(n.created_at).toLocaleString("en-NG")}
                      </small>
                    </article>
                  ))
                ) : (
                  <p className="text-xs text-ink-muted">No review notes yet.</p>
                )}
              </section>
              {detail.item.status !== "retired" ? (
                <details>
                  <summary>More actions</summary>
                  <label>
                    Retirement reason
                    <Textarea
                      maxLength={1000}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                  <Button
                    variant="danger-outline"
                    disabled={dirty || mutation.isPending || !note.trim()}
                    onClick={() => setConfirm("retire")}
                  >
                    Retire version
                  </Button>
                </details>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      {discard ? (
        <ConfirmDialog
          open
          onOpenChange={setDiscard}
          title="Discard unsaved changes?"
          description="Your saved draft will remain available."
          confirmLabel="Discard changes"
          onConfirm={() => {
            setDirty(false);
            setDiscard(false);
            if (reloadAfterDiscard) {
              setReloadAfterDiscard(false);
              void query.refetch();
            } else onClose();
          }}
        />
      ) : null}
      {confirm ? (
        <ConfirmDialog
          open
          onOpenChange={(v) => {
            if (!v && !mutation.isPending) setConfirm(null);
          }}
          title={
            confirm === "publish"
              ? "Publish this revision?"
              : confirm === "clone"
                ? "Create a revised draft?"
                : "Retire this version?"
          }
          description={
            confirm === "publish"
              ? "Publication validates this exact approved revision and replaces any currently published version. Published versions cannot be edited."
              : confirm === "clone"
                ? "Create an editable copy. The existing version stays unchanged until the revision is published."
                : "This version will no longer be offered to students. Existing attempt records remain available."
          }
          confirmLabel={
            confirm === "publish"
              ? "Publish"
              : confirm === "clone"
                ? "Create draft"
                : "Retire"
          }
          loading={mutation.isPending}
          onConfirm={() =>
            mutation.mutate({
              action: confirm,
              data: confirm === "retire" ? { reason: note } : {},
            })
          }
        >
          <MutationError error={mutation.error} />
        </ConfirmDialog>
      ) : null}
    </>
  );
}
