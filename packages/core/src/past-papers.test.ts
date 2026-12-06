import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isPaperAnswerCorrect, isPaperAnswerPresent, isPaperQuestionScorable, pastPaperCourseKey, pastPaperSession, type PastPaper } from "./past-papers";

test("Adeleke included first-semester courses all have correctly labelled question sets", () => {
  const papers: PastPaper[] = JSON.parse(readFileSync(new URL("../../../apps/web/data/past-papers.json", import.meta.url), "utf8"));
  const audit = JSON.parse(readFileSync(new URL("../../../imports/adeleke-first-semester-coverage.json", import.meta.url), "utf8"));
  for (const course of audit.courses) {
    assert.ok(!audit.excludedFaculties.includes(course.faculty));
    assert.ok(papers.some(p => pastPaperCourseKey(p.courseCode) === pastPaperCourseKey(course.code) && p.questions.length > 0), course.code);
  }
  assert.equal(pastPaperCourseKey("GST 201"), pastPaperCourseKey("AUE-GST 201"));
  assert.equal(pastPaperCourseKey("AUE-GES 100"), pastPaperCourseKey("AUE-GST 100"));
  assert.notEqual(pastPaperCourseKey("GST 111"), pastPaperCourseKey("AUE-GST 101"));
  assert.notEqual(pastPaperCourseKey("GST 112"), pastPaperCourseKey("AUE-GST 102"));
  const authored = papers.filter(p => p.id.startsWith("adeleke-20261206-"));
  assert.equal(authored.length,20);
  for (const paper of authored) {
    assert.equal(paper.kind,"practice");
    assert.equal(paper.year,"");
    assert.match(paper.notes!,/not past university examination/);
    assert.equal(paper.questions.length,5);
    for (const question of paper.questions) {
      assert.equal(question.solution?.provenance,"authored");
      assert.ok(isPaperQuestionScorable(question));
    }
  }
  assert.ok(papers.filter(p => p.id.startsWith("gst-201-philosophy-chapter-")).every(p => p.courseCode === "AUE-GST 201"));
});

test("academic sessions keep both years and undated papers stay undated", () => {
  assert.deepEqual(pastPaperSession("2017/2018"), { label: "2017/2018", start: 2017 });
  assert.deepEqual(pastPaperSession("2016–17"), { label: "2016/2017", start: 2016 });
  assert.deepEqual(pastPaperSession("1999/00"), { label: "1999/2000", start: 1999 });
  assert.deepEqual(pastPaperSession("Final examination · 2019"), { label: "2019", start: 2019 });
  assert.equal(pastPaperSession("Undated examination"), undefined);
});

test("December PDF intake preserves original scans, course mapping and unverified keys", () => {
  const papers: PastPaper[] = JSON.parse(readFileSync(new URL("../../../apps/web/data/past-papers.json", import.meta.url), "utf8"));
  const imported = papers.filter(p => p.id.startsWith("intake-20261203-"));
  assert.equal(imported.length, 31);
  assert.equal(new Set(imported.map(p => p.courseCode)).size, 12);
  const stems = new Set<string>();
  const images = new Set<string>();
  const sources = new Set<string>();
  for (const paper of imported) {
    assert.equal(paper.answerKeyAvailable, false);
    if (paper.year) assert.match(paper.year, /^20\d{2}\/20\d{2}$/);
    for (const question of paper.questions) {
      assert.equal(isPaperQuestionScorable(question), false);
      assert.match(question.source!.sha256, /^[a-f0-9]{64}$/);
      assert.ok(question.source!.page > 0);
      sources.add(question.source!.filename);
      const image = question.sourceImage!;
      assert.ok(image.width > 0 && image.height > 0 && image.alt.trim());
      assert.match(image.src, /^\/past-papers\/intake-20261203\/[\w-]+\.webp$/);
      assert.ok(readFileSync(new URL(`../../../apps/web/public${image.src}`, import.meta.url)).length > 100);
      if (paper.responseUnit === "part") {
        assert.equal(question.type, "written");
        assert.equal(images.has(image.src), false, `Repeated scan: ${image.src}`);
        images.add(image.src);
      } else {
        const stem = `${paper.courseCode}:${question.prompt.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}`;
        assert.equal(stems.has(stem), false, `Repeated question: ${question.prompt}`);
        stems.add(stem);
      }
    }
  }
  assert.equal(sources.size, 6);
  assert.equal(imported.find(p => p.id.endsWith("chm107-2018-2019"))!.courseCode, "CHM 107");
  assert.equal(imported.find(p => p.id.endsWith("cos101-2017-2018"))!.year, "2017/2018");
  assert.equal(imported.find(p => p.id.endsWith("phy101-2016-2017"))!.questions.filter(q => q.type === "written").length, 5);
  assert.equal(imported.find(p => p.id.endsWith("phy101-2017-2018"))!.questions.length, 31);
});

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
