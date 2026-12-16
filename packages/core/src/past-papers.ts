export type PaperSource = { sha256: string; filename: string; page: number };

/** Explicitly verified legacy codes only; unrelated GST subjects stay separate. */
export function pastPaperCourseKey(code: string): string {
  const key = code.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (key === "gst201") return "auegst201";
  if (key === "aueges100") return "auegst100";
  return key;
}
type QuestionBase = {
  id?: string;
  reviewNote?: string;
  option_explanations?: Record<string, string>;
  note_references?: import("./practice-correction").CourseNoteReference[];
  prompt: string;
  sourceImage?: { src: string; alt: string; width: number; height: number };
  marks?: number;
  source?: PaperSource;
  alsoAppearsIn?: { paperId: string; year: string; source: PaperSource }[];
  solution?: { text: string; provenance: "official" | "authored"; source?: PaperSource };
};
export type PaperQuestion = QuestionBase & (
  | { type?: "mcq"; options: string[]; correct: number | null }
  | { type: "written"; rubric?: string }
  | { type: "fill_in_gap"; acceptedAnswers?: string[]; verified?: boolean }
);
export type PastPaper = {
  revision?: number;
  semester?: string;
  yearUnknownConfirmed?: boolean;
  classificationConfirmed?: boolean;
  reviewIssues?: string[];
  id: string; courseCode: string; courseLabel: string; kind: "past" | "practice";
  title: string; year: string; source: string; sourceReference: string;
  answerKeyAvailable: boolean; durationMinutes: number | null; questions: PaperQuestion[];
  responseUnit?: "part";
  notes?: string;
};
export type PaperAnswer = string | number;
export function pastPaperSession(value: string): { label: string; start: number } | undefined {
  const match = value.match(/\b((?:19|20)\d{2})(?:\s*[/–-]\s*((?:(?:19|20))?\d{2}))?\b/);
  if (!match) return undefined;
  const start = Number(match[1]);
  const shortEnd = match[2]?.length === 2 ? Math.floor(start / 100) * 100 + Number(match[2]) : undefined;
  const end = shortEnd === undefined ? match[2] : shortEnd < start ? shortEnd + 100 : shortEnd;
  return { label: end ? `${start}/${end}` : String(start), start };
}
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
