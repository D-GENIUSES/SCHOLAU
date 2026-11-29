import assert from "node:assert/strict";
import test from "node:test";
import { briefFlashcardBack, briefFlashcardFront, briefFlashcardLabel, solutionLines, splitFlashcardBack } from "./flashcards";

test("flashcard topic labels stay short without forcing a question", () => {
  assert.equal(briefFlashcardLabel("Propositional logic"), "Propositional logic");
  assert.equal(briefFlashcardLabel("Exam focus: Derivatives"), "Derivatives");
  assert.ok(briefFlashcardLabel("A very long topic title that should truncate before it overwhelms a compact mobile study card on a lesson page").length <= 96);
  assert.equal(/\?$/.test(briefFlashcardLabel("Rate of change")), false);
});

test("flashcard fronts stay short", () => {
  const long = "How would you explain the complete historical development of propositional logic from Aristotle through modern symbolic systems in examination answers?";
  assert.ok(briefFlashcardFront(long).length <= 96);
  assert.match(briefFlashcardFront(long), /\?$/);
});

test("flashcard back normalization preserves every sentence and list item", () => {
  const story = "A proposition is a statement that is either true or false. Students should read the entire chapter, copy the historical background, and then rewrite every example before the tutorial. The next section continues with several pages of commentary.";
  const brief = briefFlashcardBack(story);
  assert.equal(brief, story);
  assert.ok(brief.includes("historical background"));
  assert.match(brief, /true or false/);
  const items = "• Metaphysics\n• Epistemology\n• Ethics\n• Logic";
  assert.deepEqual(briefFlashcardBack(items).split("\n"), ["Metaphysics", "Epistemology", "Ethics", "Logic"]);
});

test("long notes split on sentence boundaries without losing text", () => {
  const source = "First complete definition explains the main concept. Second complete point explains how it is used. Third complete point gives an important limitation.";
  const chunks = splitFlashcardBack(source, 72);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(" "), source);
  assert.ok(chunks.every((chunk) => !chunk.endsWith("…")));
});

test("an indivisible long sentence remains complete", () => {
  const source = "A proposition is a statement with a truth value that may be true or false and this full clause must remain intact.";
  assert.deepEqual(splitFlashcardBack(source, 24), [source]);
});

test("calculation explanations become separate steps", () => {
  const lines = solutionLines("Subtract 6 from both sides. Then divide by 2. The result is x = 6.");
  assert.equal(lines.length, 3);
  assert.deepEqual(solutionLines("Remember the definition of a proposition."), []);
});
