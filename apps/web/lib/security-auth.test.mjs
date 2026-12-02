import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { NextRequest, NextResponse } from "next/server.js";
import { safeNext } from "./utils.ts";
import { createRequestAuthenticator, isSameOriginRequest } from "./supabase/request-auth.ts";
import { chosenElectives, electiveGroups } from "./course-electives.ts";

function load(file, mocks) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  new Function("require", "exports", compiled)((id) => {
    assert.ok(id in mocks, `Unexpected dependency: ${id}`);
    return mocks[id];
  }, exports);
  return exports;
}

function submitLink(POST, request) {
  return POST(new NextRequest(request.url, { method: "POST", headers: { origin: request.nextUrl.origin }, body: request.nextUrl.searchParams }));
}

test("email links bypass the no-referrer form origin failure and persist login cookies", async () => {
  let calls = 0;
  let failure = null;
  const { GET, POST } = load("../app/auth/confirm/route.ts", {
    "next/server": { NextResponse },
    "@/lib/utils": { safeNext },
    "@/lib/env": { SUPABASE_URL: "https://backend.example", SUPABASE_ANON_KEY: "public-key" },
    "@/lib/supabase/request-auth": { isSameOriginRequest },
    "@/lib/auth-destination": { accountDestination: async () => "/home" },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => ({ auth: {
      verifyOtp: async () => {
        calls++;
        if (failure) return { data: {}, error: failure };
        options.cookies.setAll([{ name: "sb-project-auth-token", value: "session", options: { path: "/", secure: true, sameSite: "lax" } }]);
        return { data: { session: { access_token: "test-token" } }, error: null };
      },
    } }) },
  });
  const url = "https://scholau.com/auth/confirm?type=email&token_hash=test-token";
  // Chromium sends Origin: null on a no-referrer HTML form submission.
  const blocked = await POST(new NextRequest(url, { method: "POST", headers: { origin: "null" } }));
  assert.equal(blocked.status, 403);
  assert.equal(calls, 0);
  const preview = await GET(new NextRequest(url));
  assert.equal(calls, 0);
  assert.equal(preview.headers.get("referrer-policy"), "origin");
  assert.match(await preview.text(), /document.forms\[0\].submit/);
  const signedIn = await submitLink(POST, new NextRequest(url));
  assert.equal(signedIn.status, 303);
  assert.equal(signedIn.headers.get("location"), "https://scholau.com/home");
  assert.equal(signedIn.cookies.get("sb-project-auth-token").value, "session");
  assert.equal(signedIn.cookies.get("sb-project-auth-token").secure, true);
  assert.equal(calls, 1);
  failure = { code: "otp_expired", status: 403 };
  const expired = await submitLink(POST, new NextRequest(url));
  assert.equal(expired.headers.get("location"), "https://scholau.com/verify?error=link");
  assert.equal(expired.headers.get("set-cookie"), null);
});

test("confirmation works without a PKCE cookie and goes directly to the account", async () => {
  let received;
  let session = { access_token: "test-access-token" };
  const client = { auth: { verifyOtp: async (value) => { received = value; return { data: { session }, error: null }; } } };
  const { POST } = load("../app/auth/confirm/route.ts", {
    "next/server": { NextResponse },
    "@/lib/utils": { safeNext },
    "@/lib/auth-destination": { accountDestination: async (_next, authenticatedClient) => {
      assert.equal(authenticatedClient, client);
      return "/lecturer/application";
    } },
    "@/lib/env": { SUPABASE_URL: "https://backend.example", SUPABASE_ANON_KEY: "public-key" },
    "@/lib/supabase/request-auth": { isSameOriginRequest: () => true },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => { options.cookies.setAll([{ name: "session", value: "signed-in", options: { path: "/", httpOnly: true } }]); return client; } },
  });
  const result = await submitLink(POST, new NextRequest("https://scholau.vercel.app/auth/confirm?type=email&token_hash=one-use-token"));
  assert.deepEqual(received, { type: "email", token_hash: "one-use-token" });
  assert.equal(result.headers.get("location"), "https://scholau.vercel.app/lecturer/application");
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal(result.headers.get("referrer-policy"), "no-referrer");
  assert.equal(result.cookies.get("session").value, "signed-in");
  assert.equal(result.status, 303);
  session = null;
  const unsigned = await submitLink(POST, new NextRequest("https://scholau.vercel.app/auth/confirm?type=email&token_hash=no-session"));
  assert.equal(unsigned.headers.get("location"), "https://scholau.vercel.app/verify?error=confirmation-session");
});

test("recovery always reaches the password form; invalid and expired links fail safely", async () => {
  let fail = false;
  let calls = 0;
  const { POST } = load("../app/auth/confirm/route.ts", {
    "next/server": { NextResponse }, "@/lib/utils": { safeNext },
    "@/lib/auth-destination": { accountDestination: () => assert.fail("recovery must not resolve an account destination") },
    "@/lib/env": { SUPABASE_URL: "https://backend.example", SUPABASE_ANON_KEY: "public-key" },
    "@/lib/supabase/request-auth": { isSameOriginRequest: () => true },
    "@supabase/ssr": { createServerClient: () => ({ auth: { verifyOtp: async () => { calls++; if (fail) throw Error("private detail"); return { data: { session: { access_token: "test-access-token" } }, error: null }; } } }) },
  });
  const get = (query) => submitLink(POST, new NextRequest(`https://scholau.vercel.app/auth/confirm?${query}`));
  assert.equal((await get("type=recovery&token_hash=token&next=/admin")).headers.get("location"), "https://scholau.vercel.app/reset-password");
  assert.equal((await get("type=invalid&token_hash=token")).headers.get("location"), "https://scholau.vercel.app/verify?error=link");
  assert.equal(calls, 1);
  fail = true;
  const expired = await get("type=email&token_hash=token");
  assert.equal(expired.status, 503);
  assert.equal(expired.headers.get("location"), null);
  assert.match(await expired.text(), /Try again/);
  assert.equal(expired.headers.get("cache-control"), "private, no-store");
});

test("session refresh cookies survive redirects and query/hash destinations stay intact", async () => {
  let authenticated = true;
  const { updateSession } = load("./supabase/proxy.ts", {
    "next/server": { NextResponse }, "@/lib/utils": { safeNext },
    "./request-auth": { isBearerApiRequest: () => false },
    "@/lib/env": { SUPABASE_URL: "https://backend.example", SUPABASE_ANON_KEY: "public-key" },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => ({ auth: { getClaims: async () => {
      options.cookies.setAll([{ name: "session", value: authenticated ? "rotated" : "", options: { path: "/", secure: true, sameSite: "lax", maxAge: authenticated ? 3600 : 0 } }]);
      return { data: authenticated ? { claims: { sub: "account-id" } } : null };
    } } }) },
  });
  const get = (path) => updateSession(new NextRequest(`https://scholau.vercel.app${path}`));
  const result = await get("/sign-in?next=%2Fstudy%3Fsemester%3D1%23lessons");
  assert.equal(result.headers.get("location"), "https://scholau.vercel.app/study?semester=1#lessons");
  assert.equal(result.cookies.get("session").value, "rotated");
  assert.equal(result.cookies.get("session").secure, true);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  for (const next of ["/sign-in", "/sign-up?next=/sign-in", "/a/../sign-in", "/\\evil.example"]) {
    assert.equal((await get(`/sign-in?next=${encodeURIComponent(next)}`)).headers.get("location"), "https://scholau.vercel.app/auth/continue");
  }
  authenticated = false;
  const expired = await get("/admin");
  assert.equal(expired.cookies.get("session").maxAge, 0);
  assert.equal(expired.headers.get("location"), "https://scholau.vercel.app/sign-in?next=%2Fadmin");
});

test("returning users refresh on public pages, including chunked session cookies", async () => {
  let calls = 0;
  const { proxy } = load("../proxy.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/proxy": { updateSession: async () => { calls++; return NextResponse.next(); } },
  });
  for (const path of ["/home", "/sign-in", "/courses/example", "/q/example"]) {
    await proxy(new NextRequest(`https://scholau.com${path}`));
    assert.equal(calls, 0);
  }
  for (const cookie of ["sb-project-auth-token=value", "sb-project-auth-token.0=chunk; sb-project-auth-token.1=chunk"]) {
    for (const path of ["/home", "/sign-in", "/courses/example", "/q/example"]) {
      await proxy(new NextRequest(`https://scholau.com${path}`, { headers: { cookie } }));
    }
  }
  assert.equal(calls, 8);
});

test("slow refresh finishes and persists rotated cookies before navigation", async () => {
  const { updateSession } = load("./supabase/proxy.ts", {
    "next/server": { NextResponse }, "@/lib/utils": { safeNext },
    "./request-auth": { isBearerApiRequest: () => false },
    "@/lib/env": { SUPABASE_URL: "https://backend.example", SUPABASE_ANON_KEY: "public-key" },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => ({ auth: { getClaims: async () => {
      await new Promise((resolve) => setTimeout(resolve, 2600));
      options.cookies.setAll([{ name: "sb-project-auth-token", value: "rotated", options: { path: "/" } }], { Pragma: "no-cache" });
      return { data: { claims: { sub: "account-id" } }, error: null };
    } } }) },
  });
  const result = await updateSession(new NextRequest("https://scholau.com/study"));
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("location"), null);
  assert.equal(result.cookies.get("sb-project-auth-token").value, "rotated");
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal(result.headers.get("pragma"), "no-cache");
});

test("temporary auth failures fail closed without signing the user out", async () => {
  let failure;
  const { updateSession } = load("./supabase/proxy.ts", {
    "next/server": { NextResponse }, "@/lib/utils": { safeNext },
    "./request-auth": { isBearerApiRequest: () => false },
    "@/lib/env": { SUPABASE_URL: "https://backend.example", SUPABASE_ANON_KEY: "public-key" },
    "@supabase/ssr": { createServerClient: () => ({ auth: { getClaims: async () => {
      if (failure instanceof Error) throw failure;
      return { data: null, error: failure };
    } } }) },
  });
  for (const error of [new Error("offline"), { name: "AuthRetryableFetchError", status: 0 }, { status: 503 }]) {
    failure = error;
    const result = await updateSession(new NextRequest("https://scholau.com/study", { headers: { cookie: "sb-project-auth-token=saved" } }));
    assert.equal(result.status, 503);
    assert.equal(result.headers.get("location"), null);
    assert.equal(result.headers.get("set-cookie"), null);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
  }
  failure = { name: "AuthApiError", status: 400 };
  assert.equal((await updateSession(new NextRequest("https://scholau.com/study"))).status, 307);
});

test("invalid bearer credentials cannot inherit authenticated cookies", async () => {
  let cookies = 0;
  const authenticate = createRequestAuthenticator({
    cookies: async () => { cookies++; return {}; },
    bearer: () => ({ auth: { getUser: async () => ({ data: { user: null }, error: Error("invalid") }) } }),
  });
  for (const authorization of ["Basic abc", "Bearer bad-token", "Bearer two tokens"]) {
    await assert.rejects(authenticate(new Request("https://scholau.vercel.app/api/account/photo", { headers: { authorization } })), /INVALID_BEARER_TOKEN/);
  }
  assert.equal(cookies, 0);
});

test("account destination uses database roles and honors blocked accounts", async () => {
  let roles = ["student"];
  let failure;
  let onboarding = false;
  let academic;
  let offerings = [];
  const { accountDestination } = load("./auth-destination.ts", {
    "server-only": {},
    "@scholau/api": { isApiError: (error, code) => error.code === code, createScholauApi: () => ({ getMyProfile: async () => { if (failure) throw { code: failure, field_errors: { registration_required: true } }; return { roles, needs_onboarding: onboarding, academic }; }, getCatalog: async () => ({ offerings }) }) },
    "@scholau/core": { readRegistrationAcademic: () => null, ServerClock: class {} },
    "@/lib/utils": { safeNext },
    "@/lib/supabase/server": { getServerSupabase: async () => ({ auth: { getClaims: async () => ({ data: { claims: {} } }) } }) },
    "@/lib/course-electives": { chosenElectives, electiveGroups },
    "@/lib/lecturer-api": { lecturerApi: () => ({ mine: async () => ({ application: { status: "pending" } }) }) },
  });
  for (const [value, destination] of [[["admin", "student"], "/admin"], [["lecturer"], "/lecturer"], [["student"], "/home"], [[], "/lecturer/application"]]) {
    roles = value;
    assert.equal(await accountDestination(), destination);
  }
  failure = "FORBIDDEN";
  assert.equal(await accountDestination(), "/auth/deactivated");
  failure = "UNAUTHENTICATED";
  assert.equal(await accountDestination(), "/auth/deactivated?reason=unavailable");
  failure = "INVALID_STATE";
  assert.equal(await accountDestination(), "/complete-registration");
  failure = undefined;
  roles = ["student"];
  assert.equal(await accountDestination("/study?semester=1#lessons"), "/study?semester=1#lessons");
  for (const next of ["/auth/continue", "//evil.example", "/sign-in"]) assert.equal(await accountDestination(next), "/home");
  onboarding = true;
  assert.equal(await accountDestination("/study"), "/onboarding");
  onboarding = false;
  academic = { department: { name: "Law" } };
  offerings = [1, 2, 3].map((id) => ({ offering_id: String(id), elective_group: "Law 500", elective_selection_count: 2, enrolled: id === 1 }));
  assert.equal(await accountDestination(), "/onboarding/courses");
  offerings[1].enrolled = true;
  assert.equal(await accountDestination(), "/home");
});
