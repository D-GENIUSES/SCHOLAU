import { isBearerApiRequest } from "./request-auth";
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { safeNext } from "@/lib/utils";

const PUBLIC_PATHS = ["/", "/home", "/sign-in", "/sign-up", "/verify", "/recover", "/reset-password", "/privacy", "/terms", "/auth", "/offline"];
const AUTH_PAGES = ["/sign-in", "/sign-up"];

function isPublic(pathname: string) {
  const publicCourse = pathname === "/courses" || (pathname.startsWith("/courses/") && !pathname.includes("/challenges"));
  return pathname === "/api/auth/signup"
    || pathname === "/api/auth/signup/email"
    || pathname === "/api/auth/google-signup-attempt"
    || pathname === "/api/shared-questions"
    || /^\/q\/[^/]+(?:\/answer)?$/.test(pathname)
    || publicCourse
    || PUBLIC_PATHS.some((p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`)));
}

/** Refreshes the Supabase session cookie and gates protected routes on authentication. */
export async function updateSession(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/app-version") return NextResponse.next({ request });
  if (
    request.nextUrl.pathname === "/api/material-ingestion/worker" &&
    request.headers.get("x-ingestion-worker-secret")
  ) {
    return NextResponse.next({ request });
  }
  if (isBearerApiRequest(request)) return NextResponse.next({ request });
  if (process.env.NODE_ENV === "development" && (
    request.nextUrl.pathname === "/design-preview" || request.nextUrl.pathname === "/design-preview/play" || request.nextUrl.pathname === "/design-preview/admin" || /^\/design-preview\/battle-flow\/[^/]+$/.test(request.nextUrl.pathname)
  )) {
    return NextResponse.next({ request });
  }
  let response = NextResponse.next({ request });
  const redirectWithCookies = (url: URL) => {
    const redirected = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirected.cookies.set(cookie));
    redirected.headers.set("Cache-Control", "private, no-store");
    return redirected;
  };

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY || "missing-anon-key", {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        const previous = response;
        response = NextResponse.next({ request });
        previous.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
        response.headers.set("Cache-Control", "private, no-store");
      },
    },
  });

  let userId: string | null = null;
  const unavailable = () => new NextResponse("Session verification is temporarily unavailable. Please try again.", {
    status: 503,
    headers: { "Cache-Control": "private, no-store", "Retry-After": "5" },
  });
  try {
    // Await refresh completion before returning: a rotated refresh token must
    // reach the browser in the response cookies, even on a slow connection.
    const { data, error } = await supabase.auth.getClaims();
    if (error && (error.name === "AuthRetryableFetchError" || error.status === 0 || (error.status ?? 0) >= 500)) return unavailable();
    userId = (data?.claims?.sub as string | undefined) ?? null;
  } catch {
    // A network failure is not evidence that the user signed out. Preserve
    // their cookies and fail closed without redirecting to sign-in.
    return unavailable();
  }

  const { pathname, search } = request.nextUrl;

  if (!userId && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectWithCookies(url);
  }

  if (userId && AUTH_PAGES.includes(pathname)) {
    const next = safeNext(request.nextUrl.searchParams.get("next"), "/auth/continue");
    const url = new URL(next, request.url);
    // Never bounce between the auth page and itself, even after URL normalization.
    if (AUTH_PAGES.includes(url.pathname)) {
      url.pathname = "/auth/continue";
      url.search = "";
      url.hash = "";
    }
    return redirectWithCookies(url);
  }

  return response;
}
