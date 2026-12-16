import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePastPaperExtraction } from "./past-paper-extract";
import { paperPublicationIssues } from "../past-paper-bank";
const paper = { id: "one", title: "Exam", courseCode: "MTH 101", courseLabel: "Maths", year: "2025/2026", kind: "past", source: "", sourceReference: "", answerKeyAvailable: false, durationMinutes: null, questions: [{ prompt: "What is 2 + 2?", options: ["3", "4"], page: 2 }] };
test("missing answers remain unknown and source provenance survives extraction", () => {
  const [p] = parsePastPaperExtraction({ papers: [paper] }, "exam.pdf", "a".repeat(64));
  assert.ok(p);
  assert.equal(p.questions[0]!.correct, null);
  assert.equal(p.questions[0]!.source?.page, 2);
  assert.equal(p.classificationConfirmed, false);
  assert.ok(paperPublicationIssues(p).includes("Confirm the academic classification."));
});
test("multiple exams have independent stable question IDs; invalid answers and years fail", () => {
  const result = parsePastPaperExtraction({ papers: [paper, paper] }, "exam.pdf", "a".repeat(64));
  assert.notEqual(result[0]!.questions[0]!.id,result[1]!.questions[0]!.id);
  assert.throws(() => parsePastPaperExtraction({ papers: [{...paper, year: "2026/2025"}] }, "f", "h"));
  assert.throws(() => parsePastPaperExtraction({ papers: [{...paper, questions: [{...paper.questions[0], correct: 2}]}] }, "f", "h"));
});
test("unknown years and unresolved review notes require explicit resolution", () => {
  const [p] = parsePastPaperExtraction({ papers: [{...paper, year: "", questions: [{...paper.questions[0], reviewNote: "Diagram unclear"}]}] }, "f", "h");
  assert.ok(p);
  assert.ok(paperPublicationIssues(p).some(i=>i.includes("year")));
  assert.ok(paperPublicationIssues(p).some(i=>i.includes("Diagram unclear")));
});
