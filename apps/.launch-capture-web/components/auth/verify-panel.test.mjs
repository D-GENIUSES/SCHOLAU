import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
function harness(verifyOtp) {
  const slots = []; let cursor = 0; const redirects = [];
  const hooks = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], v => { slots[i] = typeof v === "function" ? v(slots[i]) : v; }]; },
    useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useEffect() {},
  };
  const component = () => null;
  const mocks = {
    react: hooks, "react/jsx-runtime": jsx, "next/link": { default: component },
    "@scholau/core": { emailSchema: { safeParse: email => ({ success: true, data: email }) } },
    "@/components/ui/button": { Button: component }, "@/components/ui/field": { Field: component },
    "@/components/ui/input": { Input: component }, "./auth-heading": { AuthHeading: component },
    "./auth-errors": { authErrorMessage: () => "Retry" }, "@/lib/utils": { safeNext: value => value || "/home" },
    "@/lib/supabase/browser": { getBrowserSupabase: () => ({ auth: { verifyOtp } }) },
  };
  const source = ts.transpileModule(readFileSync(new URL("./verify-panel.tsx", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  new Function("require", "exports", "window", source)(id => { assert.ok(id in mocks, id); return mocks[id]; }, exports, { location: { replace: path => redirects.push(path) } });
  const render = () => { cursor = 0; return exports.VerifyPanel({ email: "qa@example.com", next: "/study" }); };
  const find = (node, predicate) => {
    if (!node || typeof node !== "object") return;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) { const result = find(child, predicate); if (result) return result; }
  };
  return { slots, redirects, input: () => find(render(), n => n.type === "input" && n.props.id === "signup-code"), submit: () => find(render(), n => n.type === "form").props.onSubmit({ preventDefault() {} }) };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test("pasting six digits preserves leading zeros and suppresses concurrent verification", async () => {
  let resolve, calls = [];
  const app = harness(args => { calls.push(args); return new Promise(r => { resolve = r; }); });
  app.input().props.onChange({ target: { value: "012 345" } });
  app.submit();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], { email: "qa@example.com", token: "012345", type: "email" });
  resolve({ data: { session: { access_token: "fixture" } }, error: null }); await flush();
  assert.deepEqual(app.redirects, ["/auth/continue?next=%2Fstudy"]);
});
test("expired code clears input and allows a fresh attempt", async () => {
  let calls = 0;
  const app = harness(async () => { calls++; return { data: {}, error: { code: "otp_expired" } }; });
  app.input().props.onChange({ target: { value: "123456" } }); await flush();
  assert.equal(app.input().props.value, "");
  app.input().props.onChange({ target: { value: "654321" } }); await flush();
  assert.equal(calls, 2); assert.equal(app.redirects.length, 0);
});
test("network interruption retains the code and allows retry", async () => {
  let calls = 0;
  const app = harness(async () => { calls++; throw Error("offline"); });
  app.input().props.onChange({ target: { value: "012345" } }); await flush();
  assert.equal(app.input().props.value, "012345");
  app.submit(); await flush(); assert.equal(calls, 2);
});
