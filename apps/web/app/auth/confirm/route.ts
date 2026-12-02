import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/supabase/request-auth";
import { safeNext } from "@/lib/utils";
import { accountDestination } from "@/lib/auth-destination";

const OTP_TYPES: readonly EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

function isOtpType(value: string | null): value is EmailOtpType {
  return value !== null && (OTP_TYPES as readonly string[]).includes(value);
}

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function escape(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function confirmation(token: string, type: string, next: string) {
  const retryUrl = `/auth/confirm?${new URLSearchParams({ token_hash: token, type, next })}`;
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm your email Â· ScholAu</title><style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f6f8f5;color:#182230;font:16px/1.6 system-ui,sans-serif}main{width:100%;max-width:440px;padding:32px;background:white;border:1px solid #dde5df;border-radius:20px}h1{font-size:28px;line-height:1.2}p{color:#526057}a{display:block;text-align:center;text-decoration:none;width:100%;padding:14px;border:0;border-radius:10px;background:#176749;color:white;font:inherit;font-weight:650;cursor:pointer}.brand{font-weight:750;color:#176749}
  </style></head><body><main><div class="brand">ScholAu</div><h1>Connection interrupted</h1><p>We could not connect to the verification service. Please try again.</p><a href="${escape(retryUrl)}">Try again</a></main></body></html>`, {
    status: 503,
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Retry-After": "5" },
  });
}

function redirect(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url), { status: 303, headers });
}

export function HEAD() {
  return new NextResponse(null, { status: 204, headers });
}

/** Email links establish the session directly, including on another device. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  // Old provider-hop templates may still send PKCE codes during rollout.
  if (params.has("code")) {
    const query = new URLSearchParams({ code: params.get("code")!, next: safeNext(params.get("next"), "/auth/continue") });
    return redirect(request, `/auth/callback?${query}`);
  }
  const token = params.get("token_hash");
  const type = params.get("type");
  if (!token || token.length > 2048 || !isOtpType(type)) return redirect(request, "/verify?error=link");
  const next = safeNext(params.get("next"), "/auth/continue");
  const nonce = crypto.randomUUID();
  // Mail previews can fetch this page without spending the one-use token.
  return new NextResponse(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Signing in · ScholAu</title><form method="post" action="/auth/confirm"><input type="hidden" name="token_hash" value="${escape(token)}"><input type="hidden" name="type" value="${escape(type)}"><input type="hidden" name="next" value="${escape(next)}"><noscript><button>Continue to ScholAu</button></noscript></form><script nonce="${nonce}">function enter(){if(document.visibilityState==="visible"){document.removeEventListener("visibilitychange",enter);document.forms[0].submit()}}document.addEventListener("visibilitychange",enter);enter()</script></html>`, {
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "origin", "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'` },
  });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return new NextResponse("Invalid request origin", { status: 403, headers });
  let form: FormData;
  try { form = await request.formData(); } catch { return redirect(request, "/verify?error=link"); }
  const token = form.get("token_hash");
  const rawType = form.get("type");
  const type = typeof rawType === "string" ? rawType : null;
  if (typeof token !== "string" || !token || token.length > 2048 || !isOtpType(type)) return redirect(request, "/verify?error=link");
  const requestedNext = form.get("next");
  const next = safeNext(typeof requestedNext === "string" ? requestedNext : null, "/auth/continue");
  return verifyConfirmation(request, token, type, next);
}

async function verifyConfirmation(request: NextRequest, token: string, type: EmailOtpType, next: string) {
  const pending = new Map<string, { name: string; value: string; options: CookieOptions }>();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => cookies.forEach((cookie) => {
        request.cookies.set(cookie.name, cookie.value);
        pending.set(cookie.name, cookie);
      }),
    },
  });
  const finish = (response: NextResponse) => {
    pending.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    return response;
  };
  try {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: token });
    if (error) {
      // Record only structured codes; never tokens, emails, URLs or provider messages.
      console.warn("email_confirmation_failed", { stage: "verify", code: error.code, status: error.status });
      if (error.name === "AuthRetryableFetchError" || error.status === 0 || (error.status ?? 0) >= 500 || error.status === 429) {
        return finish(confirmation(token, type, next));
      }
      return finish(redirect(request, "/verify?error=link"));
    }
    if (!data.session && type !== "email_change") return finish(redirect(request, "/verify?error=confirmation-session"));
    return finish(redirect(request, type === "recovery" ? "/reset-password" : await accountDestination(next, supabase)));
  } catch {
    console.warn("email_confirmation_failed", { stage: "verify", code: "unavailable" });
    return finish(confirmation(token, type, next));
  }
}
