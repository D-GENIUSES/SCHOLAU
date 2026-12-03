import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpile(readFileSync(new URL("../apps/web/lib/assessment-activity.ts", import.meta.url), "utf8"), { module: ts.ModuleKind.CommonJS });
function fixture(options = { reportOnReturn: true }) {
  const document = new EventTarget();
  document.hidden = false;
  document.hasFocus = () => !document.hidden;
  const window = new EventTarget();
  Object.assign(window, { screen: { availWidth: 1000, availHeight: 800 }, outerWidth: 1000, outerHeight: 800 });
  const exports = {};
  vm.runInNewContext(source, { exports, document, window, setTimeout, clearTimeout });
  const flags = [];
  const stop = exports.observeAssessmentWindow(kind => flags.push(kind), () => {}, options);
  const send = (target, name) => target.dispatchEvent(new Event(name));
  return { document, window, flags, stop, send };
}

test("quiz reload discards blur, hidden and fullscreen unload signals", () => {
  const f = fixture();
  f.send(f.window, "blur");
  f.document.hidden = true;
  f.send(f.document, "visibilitychange");
  f.send(f.document, "fullscreenchange");
  f.send(f.window, "pagehide");
  f.stop();
  assert.deepEqual(f.flags, []);
  const reloaded = fixture();
  assert.deepEqual(reloaded.flags, []);
  reloaded.stop();
});

test("switching away and returning still flags once", () => {
  const f = fixture();
  f.send(f.window, "blur");
  f.document.hidden = true;
  f.send(f.document, "visibilitychange");
  assert.deepEqual(f.flags, []);
  f.document.hidden = false;
  f.send(f.document, "visibilitychange");
  f.send(f.window, "focus");
  assert.deepEqual(f.flags, ["focus_lost"]);
  f.stop();
});

test("existing immediate reporting remains the default", () => {
  const f = fixture({});
  f.send(f.window, "blur");
  assert.deepEqual(f.flags, ["focus_lost"]);
  f.stop();
});

test("restored pages resume monitoring and cleanup removes listeners", () => {
  const f = fixture();
  f.send(f.window, "blur");
  f.send(f.window, "pagehide");
  f.send(f.window, "pageshow");
  f.send(f.window, "focus");
  assert.deepEqual(f.flags, []);
  f.send(f.window, "blur");
  f.send(f.window, "focus");
  assert.deepEqual(f.flags, ["focus_lost"]);
  f.stop();
  f.send(f.window, "blur");
  f.send(f.window, "focus");
  assert.equal(f.flags.length, 1);
});
