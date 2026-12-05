import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const PENDING_SIGNUP_COOKIE = "scholau-pending-signup";
export const PENDING_SIGNUP_SECONDS = 1800;
function key() {
  const value = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!value) throw new Error("Missing signup signing key");
  return value;
}
export function signPendingSignup(id: string, email: string) {
  const payload = Buffer.from(JSON.stringify({ id, email, expires: Date.now() + PENDING_SIGNUP_SECONDS * 1000 })).toString("base64url");
  return payload + "." + createHmac("sha256", key()).update(payload).digest("base64url");
}
export function readPendingSignup(value?: string): { id: string; email: string } | null {
  if (!value) return null;
  try {
    const [payload, signature] = value.split(".");
    if (!payload || !signature || value.split(".").length !== 2) return null;
    const expected = createHmac("sha256", key()).update(payload).digest();
    const supplied = Buffer.from(signature, "base64url");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof data.id === "string" && typeof data.email === "string" && data.expires > Date.now() ? data : null;
  } catch { return null; }
}
export const pendingCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const,
  path: "/api/auth/signup", maxAge: PENDING_SIGNUP_SECONDS,
};
