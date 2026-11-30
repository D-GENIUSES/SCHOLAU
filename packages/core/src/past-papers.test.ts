import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isPaperAnswerCorrect, isPaperAnswerPresent, isPaperQuestionScorable, type PastPaper } from "./past-papers";

test("written responses never receive automatic marks; blank strings are unanswered", () => {
  assert.equal(isPaperQuestionScorable({ type: "written", prompt: "Explain", marks: 6 }), false);
  assert.equal(isPaperAnswerPresent("  \n "), false);
  assert.equal(isPaperAnswerPresent(0), true);
  assert.equal(isPaperAnswerCorrect({ type: "mcq", prompt: "Pick", options: ["A", "B"], correct: 0 }, 0), true);
});
test("gap answers require a verified key and normalise whitespace/case", () => {
  const question = { type: "fill_in_gap" as const, prompt: "___", acceptedAnswers: ["feasibility study"] };
  assert.equal(isPaperAnswerCorrect(question, "feasibility study"), false);
  assert.equal(isPaperAnswerCorrect({ ...question, verified: true }, " Feasibility  STUDY "), true);
  assert.equal(isPaperAnswerCorrect({ ...question, verified: true }, "feasibility"), false);
});
test("the attachment batch preserves course boundaries, provenance, complete keys and exam metadata", () => {
  const papers: PastPaper[] = JSON.parse(readFileSync(new URL("../../../apps/web/data/past-papers.json", import.meta.url), "utf8"));
  const ids = new Set<string>();
  for (const paper of papers) {
    assert.equal(ids.has(paper.id), false); ids.add(paper.id);
    assert.ok(["past", "practice"].includes(paper.kind));
    assert.ok(paper.questions.length);
    for (const question of paper.questions) {
      assert.ok(question.prompt.trim());
      if (question.type !== "written" && question.type !== "fill_in_gap") {
        assert.ok(question.options.length >= 2);
        if (question.correct != null) assert.ok(Number.isInteger(question.correct) && question.correct >= 0 && question.correct < question.options.length);
      }
      if (paper.id.startsWith("computing-20261130-")) {
        assert.match(question.source!.sha256, /^[a-f0-9]{64}$/);
        assert.ok(question.source!.page > 0);
        if (question.solution) assert.ok(["official", "authored"].includes(question.solution.provenance));
      }
    }
  }
  const exam = papers.find(p => p.id === "computing-20261130-csc-309-midsemester-2025")!;
  assert.equal(exam.kind, "past"); assert.equal(exam.durationMinutes, 30);
  assert.equal(exam.year, "2025/2026"); assert.equal(exam.questions.length, 3);
  assert.deepEqual(exam.questions.map(q => q.marks), [4, 6, 5]);
  assert.ok(exam.questions.every(q => q.solution?.provenance === "official"));
  const solution = papers.find(p => p.id === "computing-20261130-csc-322-test")!;
  assert.equal(solution.year, ""); assert.equal(solution.questions.length, 12);
  assert.equal(solution.questions.filter(isPaperQuestionScorable).length, 5);
  assert.ok(papers.find(p => p.id === "computing-20261130-csc-301-tutorial")!.questions.length === 20);
  assert.ok(papers.find(p => p.id === "computing-20261130-automata-exercises")!.courseCode === "AUE-CSC 301");
});
