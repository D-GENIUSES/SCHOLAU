import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import vm from "node:vm";
import test from "node:test";

const web = createRequire(resolve("apps/web/package.json"));
const ts = web("typescript");
const jsx = web("react/jsx-runtime");

function load(file, dependencies) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, require(name) {
    if (name === "react/jsx-runtime") return jsx;
    if (Object.hasOwn(dependencies, name)) return dependencies[name];
    throw new Error(`Unexpected dependency ${name}`);
  } });
  return exports.default;
}

const shell = () => null;
const unavailable = () => null;
function layout(session) {
  return load("apps/web/app/(student)/layout.tsx", {
    "@/components/shell/app-shell": { AppShell: shell },
    "@/components/service-unavailable": { ServiceUnavailable: unavailable },
    // Deliberately no summary API: rendering must only depend on authorization.
    "@/lib/session": { requireOnboardedSession: session },
  });
}

test("student shell opens after authorization without waiting for the home API", async () => {
  const profile = { roles: ["student"], display_name: "Amara" };
  const render = layout(async path => {
    assert.equal(path, "/home");
    return { kind: "ok", userId: "student-a", profile };
  });
  const result = await render({ children: "page" });
  assert.equal(result.type, shell);
  assert.equal(result.key, "student-a");
  assert.equal(result.props.initialProfile, profile);
  assert.equal(result.props.children, "page");
  assert.equal(result.props.isAdmin, false);
});

test("failed authorization cannot render the student shell", async () => {
  const result = await layout(async () => ({ kind: "unavailable", reference: "SA-TEST", message: "Unavailable" }))({ children: "private" });
  assert.equal(result.type, unavailable);
  assert.equal(result.props.reference, "SA-TEST");
  const redirect = new Error("redirect to sign-in");
  await assert.rejects(layout(async () => { throw redirect; })({ children: "private" }), error => error === redirect);
});

test("assessment reads start together and preserve independent failures", async () => {
  let releaseOverview;
  const overview = new Promise(resolve => { releaseOverview = resolve; });
  let quizStarted = false;
  const route = () => null;
  const render = load("apps/web/app/(student)/study/courses/[offeringId]/assessments/page.tsx", {
    react: web("react"),
    "@scholau/api": { isApiError: () => false },
    "@/lib/session": { getSessionApi: async () => ({
      getCourseOverview: () => overview,
      listCourseQuizzes: async () => { quizStarted = true; throw new Error("quiz unavailable"); },
    }) },
    "@/components/ui/states": { LoadingState: () => null },
    "./assessments-route": { AssessmentsRoute: route },
  });
  const pending = render({ params: Promise.resolve({ offeringId: "course-a" }) });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(quizStarted, true, "quiz request must start while overview is unresolved");
  releaseOverview({ title: "Overview" });
  const result = await pending;
  const props = result.props.children.props;
  assert.equal(props.initialOverview.title, "Overview");
  assert.equal(props.initialQuizList, undefined);
  assert.match(props.quizListError, /quiz unavailable/);
});
