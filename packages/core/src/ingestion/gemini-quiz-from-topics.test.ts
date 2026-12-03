import { parseExtractedQuiz } from "./gemini-quiz-extract";
import { geminiConceptResultSchema } from "./schemas";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assessQuizTopicSources,
  buildQuizFromTopicsPrompt,
  parseGeneratedTopicQuiz,
  quizGenerateFromTopicsInputSchema,
} from "./gemini-quiz-from-topics";

const sources = [
  {
    module_title: "Logic",
    lesson_title: "Propositions",
    objective: "Identify propositions",
    text: "A proposition is a declarative statement that is true or false. Negation reverses truth value.",
  },
  {
    module_title: "Logic",
    lesson_title: "Connectives",
    objective: "",
    text: "Conjunction is true only when both parts are true. Disjunction is true when at least one part is true.",
  },
];

test("generation input enforces 10–200 questions and at least one source", () => {
  assert.throws(() => quizGenerateFromTopicsInputSchema.parse({
    courseCode: "CSC 203",
    sources,
    questionCount: 9,
  }));
  assert.throws(() => quizGenerateFromTopicsInputSchema.parse({
    courseCode: "CSC 203",
    sources,
    questionCount: 201,
  }));
  assert.throws(() => quizGenerateFromTopicsInputSchema.parse({
    courseCode: "CSC 203",
    sources: [],
    questionCount: 10,
  }));
  const ok = quizGenerateFromTopicsInputSchema.parse({
    courseCode: "CSC 203",
    sources,
    questionCount: 12,
  });
  assert.equal(ok.questionCount, 12);
  assert.equal(ok.sources.length, 2);
});

test("topic prompt asks for exact count and grounds in sources", () => {
  const prompt = buildQuizFromTopicsPrompt({
    courseCode: "CSC 203",
    sources,
    questionCount: 12,
  });
  assert.match(prompt, /exactly 12 questions/i);
  assert.match(prompt, /CSC 203/);
  assert.match(prompt, /Propositions/);
  assert.match(prompt, /Conjunction is true only when both parts are true/);
});

test("assessQuizTopicSources flags thin lessons before large batches", () => {
  const short = assessQuizTopicSources(
    [{ lesson_title: "Intro", text: "x".repeat(400) }],
    20,
  );
  assert.ok(short.warning);
  const healthy = assessQuizTopicSources(
    [{ lesson_title: "Intro", text: "x".repeat(2000) }],
    20,
  );
  assert.equal(healthy.warning, null);
});

test("single-lesson prompt encourages depth for larger sets", () => {
  const prompt = buildQuizFromTopicsPrompt({
    courseCode: "CSC 203",
    sources: [sources[0]!],
    questionCount: 20,
  });
  assert.match(prompt, /Vary stems, subtopics/);
  assert.doesNotMatch(prompt, /Balance coverage across the listed sources/);
});

test("parseGeneratedTopicQuiz validates correct index and near-exact counts", () => {
  const questions = Array.from({ length: 12 }, (_, i) => ({
    prompt: `Question ${i + 1}?`,
    options: ["A", "B", "C", "D"],
    correct: 1,
    explanation: "Because B.",
  }));
  const exact = parseGeneratedTopicQuiz({ questions }, 12);
  assert.equal(exact.questions.length, 12);

  const near = parseGeneratedTopicQuiz({ questions: questions.slice(0, 11) }, 12);
  assert.equal(near.questions.length, 11);

  assert.throws(() => parseGeneratedTopicQuiz({
    questions: [{ prompt: "Q?", options: ["A", "B"], correct: 5 }],
  }, 10));

  assert.throws(() => parseGeneratedTopicQuiz({
    questions: questions.slice(0, 5),
  }, 12));
});


test("all generated question formats reject references to teaching materials", () => {
  for (const type of ["mcq", "written", "fill_blank", "oral"] as const) {
    for (const prompt of ["According to the uploaded materials, what is a cell?", "According to chapter X, what is a cell?", "In the lesson's example, what happens?", "What does Source 1 describe?"]) {
      const question = type === "mcq"
        ? { type, prompt, options: ["A", "B"], correct: 0 }
        : { type, prompt, expected_answer: "A" };
      assert.throws(() => parseGeneratedTopicQuiz({ questions: Array(10).fill(question) }, 10, [type]));
    }
  }
});

test("source references in options and explanations are rejected without banning subject attribution", () => {
  const question = { prompt: "According to Newton's second law, what is force?", options: ["Mass times acceleration", "Mass divided by acceleration"], correct: 0 };
  assert.equal(parseGeneratedTopicQuiz({ questions: Array(10).fill(question) }, 10).questions.length, 10);
  for (const extra of [{ explanation: "The notes give the answer." }, { options: ["As stated in the uploaded material", "B"] }]) {
    assert.throws(() => parseGeneratedTopicQuiz({ questions: Array(10).fill({ ...question, ...extra }) }, 10));
  }
});


test("extracted questions, checkpoints and learning/battle stems enforce the same rule", () => {
  assert.throws(() => parseExtractedQuiz({ questions: [{ prompt: "According to the notes, what is a cell?", options: ["A", "B"], correct: 0 }] }));
  const base = { title: "Cells", blocks: [{ type: "checkpoint", question: "According to chapter 1, what is a cell?", options: ["A", "B"], correct_index: 0, explanation: "A cell is a unit of life." }] };
  assert.equal(geminiConceptResultSchema.safeParse(base).success, false);
  for (const pool of ["learning_questions", "battle_questions"]) {
    const question = { prompt: "What does Source 1 say?", explanation: "An explanation.", answer_format: "standard", options: ["A", "B", "C", "D"].map(label => ({ label, body: label })), correct_option: "A" };
    assert.equal(geminiConceptResultSchema.safeParse({ ...base, blocks: [{ type: "paragraph", text: "Cells are units of life." }], [pool]: [question] }).success, false);
  }
});
