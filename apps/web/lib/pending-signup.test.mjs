import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createHmac, timingSafeEqual } from "node:crypto";
import ts from "typescript";

test("signup authorization rejects forged, malformed and expired cookies", () => {
  const source = ts.transpileModule(readFileSync(new URL("./pending-signup.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  const process = { env: { SUPABASE_SERVICE_ROLE_KEY: "fixture-signing-key", NODE_ENV: "production" } };
  new Function("require", "exports", "process", source)(id => {
    if (id === "server-only") return {};
    assert.equal(id, "node:crypto");
    return { createHmac, timingSafeEqual };
  }, exports, process);
  const token = exports.signPendingSignup("owner", "qa@example.com");
  assert.equal(exports.readPendingSignup(token).id, "owner");
  assert.equal(exports.readPendingSignup(token + ".extra"), null);
  assert.equal(exports.readPendingSignup("invalid"), null);
  const forged = Buffer.from(JSON.stringify({ id: "other" })).toString("base64url") + "." + token.split(".")[1];
  assert.equal(exports.readPendingSignup(forged), null);
  const expired = Buffer.from(JSON.stringify({ id: "owner", email: "qa@example.com", expires: 0 })).toString("base64url");
  const signature = createHmac("sha256", "fixture-signing-key").update(expired).digest("base64url");
  assert.equal(exports.readPendingSignup(expired + "." + signature), null);
  assert.equal(exports.pendingCookieOptions.httpOnly, true);
  assert.equal(exports.pendingCookieOptions.secure, true);
});
