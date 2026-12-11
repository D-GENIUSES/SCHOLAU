"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { useScholauApi } from "@scholau/api/react";
import { courseNoteHref, type PracticeCorrection as Correction } from "@scholau/core";
import { MathText } from "@/components/math/math-text";
import { SolutionWalkthrough } from "@/components/math/solution-walkthrough";

export function PracticeCorrection({ correction, options = [], correctOptionId, selectedOptionId, showUnanswered = false }: {
  correction: Correction;
  options?: readonly { id: string; body: string }[];
  correctOptionId?: string | null;
  selectedOptionId?: string | null;
  showUnanswered?: boolean;
}) {
  return <div className="flex min-w-0 flex-col gap-3 text-ink">
    <SolutionWalkthrough explanation={correction.explanation} steps={correction.steps} />
    {showUnanswered && !selectedOptionId ? <p className="text-sm text-ink-muted">Not answered</p> : null}
    {options.length > 0 && correction.option_explanations && options.every(option => correction.option_explanations?.[option.id]?.trim()) ? <ol aria-label="Explanation for each option" className="flex list-none flex-col gap-3 p-0">
      {options.map((option, index) => {
        const correct = option.id === correctOptionId;
        const selected = option.id === selectedOptionId;
        const Icon = correct ? CheckCircle2 : XCircle;
        return <li key={option.id} className="rounded-control border border-line bg-surface-card p-3">
          <p className="whitespace-pre-wrap break-words font-semibold"><span>{String.fromCharCode(65 + index)}. </span><MathText text={option.body} /></p>
          <p className="my-1 flex flex-wrap items-center gap-2 text-sm">
            <span className={correct ? "inline-flex items-center gap-1 text-success" : "inline-flex items-center gap-1 text-ink-muted"}><Icon className="size-4" aria-hidden />{correct ? "Correct option" : "Incorrect option"}</span>
            {selected ? <span className="font-semibold">Your answer</span> : null}
          </p>
          <p className="whitespace-pre-wrap break-words text-sm"><MathText text={correction.option_explanations![option.id]!} /></p>
        </li>;
      })}
    </ol> : null}
    {correction.note_references?.length ? <CorrectionNotes references={correction.note_references} /> : null}
  </div>;
}

function CorrectionNotes({ references }: { references: NonNullable<Correction["note_references"]> }) {
  const api = useScholauApi();
  const notes = useQuery({
    queryKey: ["scholau", "correction-notes", references],
    queryFn: () => api.resolvePracticeNotes(references),
    enabled: references.length > 0,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  return <>
    {!notes.isError && !notes.isFetching && references.length > 0 && notes.data?.notes.map(note => <a key={`${note.lesson_version_id}:${note.section_id}`} className="text-sm font-semibold text-brand-primary underline" href={courseNoteHref(note)} target="_blank" rel="noopener noreferrer">
      Read more in course notes: {note.lesson_title} : {note.section_title}<span className="sr-only"> (opens in a new tab)</span>
    </a>)}
  </>;
}
