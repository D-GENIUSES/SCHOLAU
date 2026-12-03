import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSameOriginRequest } from "@/lib/supabase/request-auth";
import { readPhotoBody } from "@/lib/profile-photo-server";
import { PENDING_SIGNUP_COOKIE, pendingCookieOptions, signPendingSignup } from "@/lib/pending-signup";

const schema = z.object({
  email: z.email(), password: z.string().min(8).max(1024),
  options: z.object({ data: z.record(z.string(), z.unknown()), emailRedirectTo: z.string().url() }),
});
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: { message: "Invalid origin" } }, { status: 403 });
  try {
    const input = schema.parse(JSON.parse((await readPhotoBody(request, 32768)).toString()));
    if (new URL(input.options.emailRedirectTo).origin !== new URL(request.headers.get("origin")!).origin) throw new Error("Invalid redirect");
    const client = await getServerSupabase();
    const result = await client.auth.signUp(input);
    const response = NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    if (!result.error && !result.data.session && result.data.user?.identities?.length && !result.data.user.email_confirmed_at) {
      response.cookies.set(PENDING_SIGNUP_COOKIE, signPendingSignup(result.data.user.id, input.email), pendingCookieOptions);
    }
    return response;
  } catch {
    return NextResponse.json({ error: { message: "Registration could not be completed. Please try again." } }, { status: 400 });
  }
}
