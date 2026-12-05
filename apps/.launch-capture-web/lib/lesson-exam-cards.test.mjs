import assert from "node:assert/strict";
import test from "node:test";
import { buildExamFlashcards, lessonCardText } from "./lesson-exam-cards.ts";

test("buildExamFlashcards maps lesson content into multiple compact notes", () => {
  const cards = buildExamFlashcards({
    lesson_id: "lesson-1",
    title: "Introduction to Philosophy",
    objective: "Define philosophy and its branches for exam answers.",
    blocks: [
      { type: "heading", text: "What is philosophy?", level: 2 },
      { type: "paragraph", text: "Philosophy is the study of fundamental questions about existence and knowledge." },
      { type: "list", items: ["Metaphysics", "Epistemology", "Ethics", "Logic"], ordered: false },
      { type: "heading", text: "What to remember", level: 2 },
      { type: "paragraph", text: "State a definition first, then give one concrete example in exams." },
      { type: "checkpoint", question: "Philosophy primarily deals with?", options: ["Recipes", "Fundamental questions"], correct_index: 1, explanation: "It asks why and how we know." },
      { type: "callout", tone: "tip", text: "Examiners love short definitions first, then one example." },
    ],
  });

  assert.ok(cards.length >= 5);
  assert.ok(cards.every((c) => !c.back.endsWith("…")));
  assert.ok(cards.every((c) => c.front.length <= 96));
  assert.equal(cards.some((c) => c.tag === "tip" && /examiners/i.test(c.back)), true);
  assert.equal(cards.some((c) => c.tag === "focus" && c.back.includes("Define philosophy")), true);
  assert.equal(cards.some((c) => c.tag === "section" && c.front.toLowerCase().includes("philosophy")), true);
  assert.equal(cards.some((c) => c.front.includes("primarily deals")), false);
  assert.equal(cards.some((c) => c.front.startsWith("How would you explain")), false);
  const branches = cards.find((c) => c.front.toLowerCase().includes("philosophy") && /metaphysics/i.test(c.back));
  assert.ok(branches);
  for (const branch of ["Metaphysics", "Epistemology", "Ethics", "Logic"]) assert.ok(branches.back.includes(branch));
});

test("lesson generation keeps long notes and more than ten cards", () => {
  const sections = Array.from({ length: 12 }, (_, index) => [
    { type: "heading", text: `Topic ${index + 1}`, level: 2 },
    { type: "paragraph", text: `Topic ${index + 1} contains a complete definition and meaning. It also includes a second complete explanation that must remain available to the student.` },
  ]);
  const cards = buildExamFlashcards({ lesson_id: "long-lesson", title: "Long lesson", objective: "", blocks: sections.flat() });
  assert.ok(cards.length > 10);
  for (let i = 1; i <= 12; i++) {
    const topicCards = cards.filter(card => card.front === `Topic ${i}`);
    assert.ok(topicCards.some(card => card.back.includes("complete definition and meaning")));
    assert.ok(topicCards.some(card => card.back.includes("second complete explanation")));
  }
});

test("buildExamFlashcards returns no generic cards when lesson content is empty", () => {
  const cards = buildExamFlashcards({
    lesson_id: "empty",
    title: "Empty lesson",
    objective: "",
    blocks: [],
  });
  assert.equal(cards.length, 0);
});

test("older saved cards use lesson wording across subjects", () => {
  assert.equal(lessonCardText("Exam focus: Differentiation"), "Differentiation");
  assert.equal(lessonCardText("Explain for exams: Philosophy"), "Philosophy");
  assert.equal(lessonCardText("In exams, focus on:\n\nDerivatives"), "Derivatives");
  assert.equal(lessonCardText("Calculate the rate of change"), "Calculate the rate of change");
});
