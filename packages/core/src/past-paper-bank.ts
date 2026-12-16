import { z } from "zod";
import type { PastPaper } from "./past-papers";

const source = z.object({ sha256: z.string(), filename: z.string(), page: z.number().int().positive() });
const base = {
  id: z.string().min(1), prompt: z.string().min(1).max(20000),
  reviewNote: z.string().optional(), marks: z.number().nonnegative().optional(), source: source.optional(),
  sourceImage: z.object({ src: z.string().regex(/^\/(?!\/)/), alt: z.string(), width: z.number().positive(), height: z.number().positive() }).optional(),
  solution: z.object({ text: z.string(), provenance: z.enum(["official", "authored"]), source: source.optional() }).optional(),
};
export const bankQuestionSchema = z.union([
  z.object({ ...base, type: z.literal("mcq").optional(), options: z.array(z.string().min(1)).min(2).max(12), correct: z.number().int().nonnegative().nullable() }).passthrough().refine(q => q.correct === null || q.correct < q.options.length, "Correct answer is outside the options."),
  z.object({ ...base, type: z.literal("written"), rubric: z.string().optional() }).passthrough(),
  z.object({ ...base, type: z.literal("fill_in_gap"), acceptedAnswers: z.array(z.string().min(1)).optional(), verified: z.boolean().optional() }).passthrough(),
]);
export const bankPaperSchema = z.object({
  id: z.string().min(1), courseCode: z.string(), courseLabel: z.string(), kind: z.enum(["past", "practice"]),
  title: z.string().min(1).max(500), year: z.string().regex(/^(?:(?:19|20)\d{2}(?:\/(?:19|20)\d{2})?)?$/),
  source: z.string(), sourceReference: z.string(), answerKeyAvailable: z.boolean(),
  durationMinutes: z.number().int().positive().nullable(), questions: z.array(bankQuestionSchema).max(2000),
  semester: z.string().optional(), yearUnknownConfirmed: z.boolean().optional(), classificationConfirmed: z.boolean().optional(),
  reviewIssues: z.array(z.string()).optional(),
}).passthrough().superRefine((p, ctx) => {
  if (new Set(p.questions.map(q => q.id)).size !== p.questions.length) ctx.addIssue({ code: "custom", message: "Question IDs must be unique." });
  if (p.year.includes("/") && Number(p.year.slice(5)) <= Number(p.year.slice(0, 4))) ctx.addIssue({ code: "custom", message: "Session end must follow its start." });
});
export function paperPublicationIssues(paper: PastPaper): string[] {
  const issues = bankPaperSchema.safeParse(paper);
  return [
    ...(!issues.success ? issues.error.issues.map(i => i.message) : []),
    ...(!paper.questions.length ? ["Add at least one question."] : []),
    ...paper.questions.filter(q => q.type === "fill_in_gap" && q.verified && !q.acceptedAnswers?.some(a => a.trim())).map(() => "Verified gap questions need at least one accepted answer."),
    ...(!paper.classificationConfirmed ? ["Confirm the academic classification."] : []),
    ...(paper.kind === "past" && !paper.year && !paper.yearUnknownConfirmed ? ["Enter the year or confirm it is unknown."] : []),
    ...(paper.reviewIssues ?? []),
    ...paper.questions.filter(q => q.reviewNote?.trim()).map((q, i) => `Question ${i + 1}: ${q.reviewNote}`),
  ];
}
export type BankRow = { id: string; university_id: string; course_id: string | null; department_ids: string[]; revision: number; published_revision: number | null; deleted_at: string | null; updated_at: string; draft: PastPaper; import_id: string | null };
export type BankCatalog = {
  universities: { id: string; name: string }[];
  faculties: { id: string; name: string; university_id: string }[];
  departments: { id: string; name: string; university_id: string; faculty_id: string }[];
  courses: { id: string; code: string; title: string }[];
  offerings: { course_id: string; department_id: string; university_id: string; level_id: string; semester_id: string }[];
  levels: { id: string; label: string }[];
  semesters: { id: string; name: string }[];
};
export type BankImport = { id: string; filename: string; status: "queued" | "processing" | "review" | "failed"; attempts: number; error: string | null; created_at: string; paper_ids: string[] };
export type BankData = BankCatalog & { papers: BankRow[]; imports: BankImport[] };
export type BankMutation = { action: "save" | "publish" | "withdraw" | "delete" | "restore"; id: string; revision: number; universityId: string; courseId: string | null; departmentIds: string[]; paper: PastPaper };
