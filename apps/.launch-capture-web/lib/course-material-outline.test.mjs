import assert from "node:assert/strict";
import test from "node:test";
import { courseMaterialOutline, materialTitle } from "./course-material-outline.ts";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

test("materials follow curriculum topic and lesson order without changing input", () => {
  const modules = [
    { id: "second", position: 2, title: "Programming", lessons: [] },
    { id: "first", position: 1, title: "Computer systems", lessons: [
      { lesson_id: "b", position: 2, title: "Photo 3C — Computer components.pdf", state: "completed" },
      { lesson_id: "a", position: 1, title: "Introduction_to_Computing", state: "in_progress" },
    ] },
  ];
  const snapshot = JSON.stringify(modules);
  const result = courseMaterialOutline(modules);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].lessons.map(item => [item.lesson_id, item.title, item.progress]), [
    ["a", "Introduction to Computing", 0], ["b", "Computer components", 100],
  ]);
  assert.equal(JSON.stringify(modules), snapshot);
});

test("photo references never become student-facing material titles", () => {
  assert.equal(materialTitle("foto 2C.jpg", "Computer systems · Lesson 2"), "Computer systems · Lesson 2");
  assert.equal(materialTitle("Logic — Photo 3C", "Lesson"), "Logic");
  assert.equal(materialTitle("Introduction to image processing", "Lesson"), "Introduction to image processing");
  assert.equal(materialTitle("", "Introduction"), "Introduction");
});

test("material rows open the lesson reader and expose completion, with no source downloads", () => {
  const source = readFileSync(new URL("../app/(student)/study/courses/[offeringId]/materials/page.tsx", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const icon = () => null;
  const mocks = {
    "react/jsx-runtime": jsx, react: { use: value => value },
    "next/link": { __esModule: true, default: ({ children, ...props }) => jsx.jsx("a", { ...props, children }) },
    "lucide-react": { ArrowLeft: icon, BookOpen: icon, Check: icon, ChevronRight: icon },
    "@scholau/api/react": { useCourseOverview: () => ({ data: {
      offering_id: "course", course: { code: "COS 101" }, modules: [{ id: "topic", position: 1, title: "Computer systems", lessons: [
        { lesson_id: "lesson", position: 1, title: "Photo 2C — Computer components.pdf", state: "completed", estimated_minutes: 5 },
      ] }],
    } }) },
    "@/components/ui/states": { ErrorState: icon, LoadingState: icon },
    "@/lib/course-material-outline": { courseMaterialOutline },
    "./materials.module.css": { __esModule: true, default: {} },
  };
  const exports = {};
  new Function("require", "exports", compiled)(id => { assert.ok(id in mocks, id); return mocks[id]; }, exports);
  const html = renderToStaticMarkup(jsx.jsx(exports.default, { params: { offeringId: "course" } }));
  assert.match(html, /COS 101 Course Material/);
  assert.match(html, /Computer systems/);
  assert.match(html, /href="\/study\/lessons\/lesson"/);
  assert.match(html, /aria-valuenow="100"/);
  assert.match(html, /Computer components/);
  assert.doesNotMatch(html, /Photo 2C|\.pdf|download|api\/course-materials|signedUrl/i);
});
