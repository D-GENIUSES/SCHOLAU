"use client";

import { PracticeCorrection } from "@/components/attempt/practice-correction";
import { Equation, MathText } from "@/components/math/math-text";
import { WorkedExample } from "@/components/math/worked-example";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ImageOff, Info, Lightbulb, NotebookPen } from "lucide-react";
import { useId, useState } from "react";
import { QuestionActions } from "@/components/question-actions";
import type { StudyReport, StudySource } from "@/lib/shared-study";
import { Button } from "@/components/ui/button";
import type { LessonBlock } from "@scholau/core";
import { Skeleton } from "@/components/ui/misc";
import { shuffleIndexedChoices } from "@/lib/shuffle-options";
import { cn } from "@/lib/utils";
import { normalizeNoteBlocks } from "@/lib/lesson-note-blocks";

type CalloutTone = NonNullable<Extract<LessonBlock, { type: "callout" }>["tone"]>;

const CALLOUT: Record<CalloutTone, { label: string; icon: typeof Info; box: string; iconClass: string }> = {
  info: { label: "Note", icon: Info, box: "border-[#cfe3fb] bg-surface-tint", iconClass: "text-brand-primary" },
  tip: { label: "Tip", icon: Lightbulb, box: "border-[#b8e0cc] bg-success-bg", iconClass: "text-success" },
  warning: { label: "Warning", icon: AlertTriangle, box: "border-[#f0d9a8] bg-warning-bg", iconClass: "text-warning" },
  example: { label: "Example", icon: NotebookPen, box: "border-line bg-surface-page", iconClass: "text-ink-muted" },
};

type Checkpoint = Extract<LessonBlock, { type: "checkpoint" }>;
type LessonSource =
  | { kind: "checkpoint"; version: string; lessonId: string }
  | { kind: "catalog-checkpoint"; course: string; courseCode: string; topic: string; lesson: string };

export function LessonBlocks({
  blocks, source, allCheckpoints = blocks.filter((block) => block.type === "checkpoint"),
}: {
  blocks: LessonBlock[];
  source?: LessonSource;
  allCheckpoints?: Checkpoint[];
}) {
  return (
    <div className="lesson-reading">
      {normalizeNoteBlocks(blocks).map((block, index) => {
        if (block.type !== "checkpoint") return <div key={index} id={block.section_id} className="scroll-mt-6"><Block block={block} /></div>;
        const checkpoint = allCheckpoints.indexOf(block) + 1;
        const actions = source && checkpoint ? checkpointActions(source, checkpoint) : undefined;
        return <LessonCheckpoint key={JSON.stringify([index, block])} block={block} actions={actions} />;
      })}
    </div>
  );
}

function checkpointActions(source: LessonSource, checkpoint: number): { source: StudySource; report: StudyReport } {
  if (source.kind === "checkpoint") {
    return {
      source: { kind: source.kind, version: source.version, checkpoint },
      report: { targetType: "lesson", targetId: source.lessonId, reference: `Lesson version ${source.version}, checkpoint ${checkpoint}` },
    };
  }
  const { courseCode, ...location } = source;
  return {
    source: { ...location, checkpoint },
    report: { targetType: "technical", reference: `${courseCode} / ${source.topic} / ${source.lesson} / checkpoint ${checkpoint}` },
  };
}

function Block({ block }: { block: Exclude<LessonBlock, Checkpoint> }) {
  switch (block.type) {
    case "equation":
      return <Equation expression={block.expression} reading={block.reading} display />;
    case "worked_example":
      return <WorkedExample block={block} />;
    case "paragraph":
      return <p className="whitespace-pre-line"><MathText text={block.text} /></p>;
    case "heading": {
      const level = block.level ?? 2;
      if (level === 4) return <h4 className="mt-2 text-lg font-bold"><MathText text={block.text} /></h4>;
      if (level === 3) return <h3 className="mt-3 text-xl font-bold"><MathText text={block.text} /></h3>;
      return <h2 className="mt-4 text-2xl font-bold"><MathText text={block.text} /></h2>;
    }
    case "list": {
      const items = block.items.map((item, i) => <li key={i}><MathText text={item} /></li>);
      return block.ordered ? (
        <ol className="flex list-decimal flex-col gap-1 pl-6">{items}</ol>
      ) : (
        <ul className="flex list-disc flex-col gap-1 pl-6">{items}</ul>
      );
    }
    case "image":
      return <LessonImage path={block.path} alt={block.alt} caption={block.caption} />;
    case "callout": {
      const tone = CALLOUT[block.tone ?? "info"];
      const Icon = tone.icon;
      return (
        <aside className={cn("flex gap-3 rounded-control border p-4", tone.box)}>
          <Icon className={cn("mt-0.5 size-5 shrink-0", tone.iconClass)} aria-hidden />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold">{block.title ? `${tone.label}: ${block.title}` : tone.label}</p>
            <p className="whitespace-pre-line"><MathText text={block.text} /></p>
          </div>
        </aside>
      );
    }
    case "code":
      return (
        <figure className="flex flex-col gap-1">
          {block.language ? (
            <figcaption className="text-sm font-semibold text-ink-muted">{block.language}</figcaption>
          ) : null}
          <pre
            tabIndex={0}
            aria-label={block.language ? `${block.language} code` : "Code"}
            className="max-w-full whitespace-pre-wrap break-words rounded-control border border-line bg-surface-page p-4 text-sm text-ink"
          >
            <code>{block.code}</code>
          </pre>
        </figure>
      );
    default:
      return null;
  }
}

function LessonCheckpoint({ block, actions }: { block: Checkpoint; actions?: { source: StudySource; report: StudyReport } }) {
  const id = useId();
  const [shuffled] = useState(() => shuffleIndexedChoices(block.options, block.correct_index));
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = selected === shuffled.correctIndex;
  return <div className="rounded-control border border-line bg-surface-page p-5">
    {actions ? <div className="flex justify-end"><QuestionActions {...actions} /></div> : null}
    <fieldset disabled={checked} aria-describedby={`${id}-note`}>
      <legend className="mb-3 font-bold">Check your understanding: <MathText text={block.question} /></legend>
      <div className="flex flex-col gap-2">
        {shuffled.options.map((option, index) => <label key={index} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-line bg-surface-card p-3">
          <input type="radio" name={id} checked={selected === index} onChange={() => setSelected(index)} />
          <span><MathText text={option} /></span>
        </label>)}
      </div>
    </fieldset>
    <p id={`${id}-note`} className="mt-3 text-sm text-ink-muted">Practice check. This does not award XP or affect your assessment score.</p>
    {!checked ? <Button className="mt-3" disabled={selected === null} onClick={() => setChecked(true)}>Check answer</Button> : null}
    <div aria-live="polite" role="status" className="mt-3">
      {checked ? <><p className="font-bold">{correct ? "Correct." : "Not quite."}</p>
        <PracticeCorrection correction={block} options={shuffled.options.map((body, index) => ({ id: String(shuffled.order[index]), body }))} correctOptionId={String(block.correct_index)} selectedOptionId={selected === null ? null : String(shuffled.order[selected])} />
        {!correct ? <><p className="mt-2">Correct answer: <MathText text={shuffled.options[shuffled.correctIndex] ?? "Unavailable"} /></p><Button className="mt-3" variant="outline" onClick={() => { setSelected(null); setChecked(false); }}>Try again</Button></> : null}
      </> : null}
    </div>
  </div>;
}

function LessonImage({ path, alt, caption }: { path: string; alt: string; caption?: string }) {
  const [broken, setBroken] = useState(false);
  const signed = useQuery({
    queryKey: ["scholau", "lesson-asset", path],
    queryFn: async () => {
      const response = await fetch(`/api/lesson-assets?path=${encodeURIComponent(path)}`, { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error("Image unavailable");
      const data: { signedUrl?: string } = await response.json();
      if (!data.signedUrl) throw new Error("Image unavailable");
      return data.signedUrl;
    },
    staleTime: 50 * 60_000,
    retry: 1,
  });

  let content;
  if (signed.isPending) {
    content = <Skeleton className="aspect-video w-full" />;
  } else if (signed.isError || broken || !signed.data) {
    content = (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-control border border-dashed border-line bg-surface-page p-4 text-center text-ink-muted">
        <ImageOff className="size-6" aria-hidden />
        <span className="text-sm">Image unavailable: {alt}</span>
      </div>
    );
  } else {
    content = (
      // Signed URLs from private storage are short-lived and not configured as next/image remote patterns.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={signed.data}
        alt={alt}
        loading="lazy"
        onError={() => setBroken(true)}
        className="h-auto w-full rounded-control border border-line"
      />
    );
  }

  return (
    <figure className="flex flex-col gap-2">
      {content}
      {caption ? <figcaption className="text-sm text-ink-muted">{caption}</figcaption> : null}
    </figure>
  );
}
