import { PracticeCorrection } from "./practice-correction";
import type { PracticeCorrection as Correction } from "@scholau/core";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export function CorrectnessBadge({ correct }: { correct: boolean }) {
  return correct ? (
    <Badge tone="success">
      <CheckCircle2 className="size-3.5" aria-hidden /> Correct
    </Badge>
  ) : (
    <Badge tone="danger">
      <XCircle className="size-3.5" aria-hidden /> Incorrect
    </Badge>
  );
}

export function AnswerFeedback({
  correct,
  explanation,
  steps,
  className,
  animate = false, correction, options, correctOptionId, selectedOptionId,
}: {
  correct: boolean;
  explanation: string | null | undefined;
  steps?: string[] | null;
  className?: string;
  animate?: boolean;
  correction?: Correction;
  options?: { id: string; body: string }[];
  correctOptionId?: string | null;
  selectedOptionId?: string | null;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-control border p-4",
        correct ? "border-[#b8e0cc] bg-success-bg" : "border-[#f3c4bf] bg-danger-bg",
        className,
      )}
    >
      <p className={cn("inline-flex items-center gap-2 font-bold", correct ? "text-success" : "text-danger")}>
        {correct ? <span className={animate ? "answer-correct-tick" : undefined} aria-hidden><CheckCircle2 className="size-5" /></span> : <XCircle className="size-5" aria-hidden />}
        {correct ? "Correct" : "Incorrect"}
      </p>
      <div className="text-ink">
        <PracticeCorrection correction={correction ?? { explanation, steps }} options={options} correctOptionId={correctOptionId} selectedOptionId={selectedOptionId} />
      </div>
    </div>
  );
}
