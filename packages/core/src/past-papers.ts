export type PaperSource = { sha256: string; filename: string; page: number };
type QuestionBase = {
  prompt: string;
  marks?: number;
  source?: PaperSource;
  solution?: { text: string; provenance: "official" | "authored"; source?: PaperSource };
};
export type PaperQuestion = QuestionBase & (
  | { type?: "mcq"; options: string[]; correct: number | null }
  | { type: "written"; rubric?: string }
  | { type: "fill_in_gap"; acceptedAnswers?: string[]; verified?: boolean }
);
export type PastPaper = {
  id: string; courseCode: string; courseLabel: string; kind: "past" | "practice";
  title: string; year: string; source: string; sourceReference: string;
  answerKeyAvailable: boolean; durationMinutes: number | null; questions: PaperQuestion[];
};
export type PaperAnswer = string | number;
export function isPaperAnswerPresent(answer: PaperAnswer | undefined): boolean {
  return typeof answer === "number" || (typeof answer === "string" && answer.trim().length > 0);
}
export function isPaperQuestionScorable(question: PaperQuestion): boolean {
  if (question.type === "written") return false;
  if (question.type === "fill_in_gap") return question.verified === true && !!question.acceptedAnswers?.length;
  return question.correct != null;
}
const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export function isPaperAnswerCorrect(question: PaperQuestion, answer: PaperAnswer | undefined): boolean {
  if (!isPaperQuestionScorable(question) || !isPaperAnswerPresent(answer)) return false;
  if (question.type === "fill_in_gap") return typeof answer === "string" && question.acceptedAnswers!.some(value => normalize(value) === normalize(answer));
  return question.type !== "written" && answer === question.correct;
}
