import { NextRequest, NextResponse } from "next/server";
import { emailSchema } from "@scholau/core";
import { getPhotoWriter, readPhotoBody } from "@/lib/profile-photo-server";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSameOriginRequest } from "@/lib/supabase/request-auth";
import { PENDING_SIGNUP_COOKIE, pendingCookieOptions, readPendingSignup, signPendingSignup } from "@/lib/pending-signup";

export async function POST(request: NextRequest) {
  const reply = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  if (!isSameOriginRequest(request)) return reply("Invalid origin", 403);
  const pending = readPendingSignup(request.cookies.get(PENDING_SIGNUP_COOKIE)?.value);
  if (!pending) return reply("Please return to signup to correct your email.", 401);
  try {
    const input = JSON.parse((await readPhotoBody(request, 2048)).toString());
    const email = emailSchema.parse(input.email);
    if (typeof input.currentEmail !== "string" || input.currentEmail.toLowerCase() !== pending.email.toLowerCase()) return reply("Please return to signup to correct your email.", 409);
    const admin = getPhotoWriter();
    if (!admin) return reply("Please try again shortly.", 503);
    const { data, error } = await admin.auth.admin.getUserById(pending.id);
    if (error || !data.user || data.user.email_confirmed_at || data.user.email?.toLowerCase() !== pending.email.toLowerCase()) {
      return reply("This signup can no longer be changed. Please sign in.", 409);
    }
    const sent = Date.parse(data.user.confirmation_sent_at || "");
    if (Date.now() - sent < 60000) return reply("Please wait a minute before requesting another code.", 429);
    if (email.toLowerCase() !== pending.email.toLowerCase()) {
      const changed = await admin.auth.admin.updateUserById(pending.id, { email });
      if (changed.error) return reply("That email could not be used. Check it or sign in with an existing account.");
    }
    const response = NextResponse.json({ email }, { headers: { "Cache-Control": "no-store" } });
    // Persist the new address even when delivery fails, so retry targets the same account.
    response.cookies.set(PENDING_SIGNUP_COOKIE, signPendingSignup(pending.id, email), pendingCookieOptions);
    const client = await getServerSupabase();
    const resent = await client.auth.resend({ type: "signup", email }).catch(() => ({ error: new Error("Email delivery unavailable") }));
    if (resent.error) return NextResponse.json({ email, error: "Your email was updated, but the code could not be sent. Please resend it." }, { headers: response.headers });
    return response;
  } catch { return reply("Please check your email and try again."); }
}
