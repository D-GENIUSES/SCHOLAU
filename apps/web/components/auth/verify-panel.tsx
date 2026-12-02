"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { emailSchema } from "@scholau/core";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { authErrorMessage } from "./auth-errors";
import { AuthHeading } from "./auth-heading";
import { safeNext } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";

const COOLDOWN_SECONDS = 60;

export function VerifyPanel({ email: initialEmail, lecturer = false, next, error }: { email?: string; lecturer?: boolean; next?: string; error?: string }) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [code, setCode] = useState("");
  const busy = useRef(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  const verify = async (token: string) => {
    if (busy.current || !/^\d{6}$/.test(token)) return;
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setStatus({ tone: "error", text: "Enter the email address you signed up with." });
      return;
    }
    busy.current = true;
    setVerifying(true);
    setStatus(null);
    let navigating = false;
    try {
      const { data, error } = await getBrowserSupabase().auth.verifyOtp({ email: parsed.data, token, type: "email" });
      if (error || !data.session) {
        if (error?.code === "otp_expired") {
          setCode("");
          setStatus({ tone: "error", text: "That code is incorrect or has expired. Try again or request a new code." });
        } else {
          setStatus({ tone: "error", text: error ? authErrorMessage(error) : "Please sign in to continue." });
        }
        return;
      }
      window.location.replace(`/auth/continue?${new URLSearchParams({ next: safeNext(next, "/home") })}`);
      navigating = true;
    } catch {
      setStatus({ tone: "error", text: "Check your connection and try again." });
    } finally {
      if (!navigating) {
        busy.current = false;
        setVerifying(false);
      }
    }
  };

  const resend = async () => {
    if (busy.current || cooldown > 0) return;
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setStatus({ tone: "error", text: parsed.error.issues[0]?.message ?? "Enter a valid email address." });
      return;
    }
    busy.current = true;
    setSending(true);
    setStatus(null);
    try {
      const { error } = await getBrowserSupabase().auth.resend({
        type: "signup",
        email: parsed.data,
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm?${new URLSearchParams({ next: safeNext(next, "/auth/continue") })}` },
      });
      if (error) {
        setStatus({ tone: "error", text: authErrorMessage(error) });
        return;
      }
      setCode("");
      setCooldown(COOLDOWN_SECONDS);
      setStatus({ tone: "ok", text: "We sent a new code. Check your inbox and use the latest code." });
    } catch {
      setStatus({ tone: "error", text: "The email could not be sent. Check your connection and try again." });
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  return (
    <>
      <AuthHeading
        title="Check your email"
        description={
          initialEmail ? (
            <>
              Enter the code we sent to <strong className="break-all text-ink">{initialEmail}</strong>.
            </>
          ) : (
            "Enter the code we sent to the email address you signed up with."
          )
        }
      />
      <div className="flex flex-col gap-4">
        {error === "link" && !status ? <Alert tone="warning">This confirmation link is invalid, expired or has already been used. Request a new email below, or sign in if you already confirmed your account.</Alert> : null}
        {error === "confirmation-session" && !status ? <Alert tone="warning">Verification did not create a session. Request a new confirmation email below.</Alert> : null}
        <p className="text-ink-muted">
          Your code expires in 10 minutes.
          {lecturer ? " Your lecturer application still requires administrator approval." : null}
        </p>
        {initialEmail ? null : (
          <Field id="verify-email" label="Email">
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        )}
        <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void verify(code); }}>
          <div>
            <label htmlFor="signup-code" className="mb-1.5 block text-xs font-semibold text-ink">Verification code</label>
            <div className="relative w-fit max-w-full">
              <div aria-hidden="true" className="pointer-events-none flex gap-1.5">
                {Array.from({ length: 6 }, (_, index) => <span key={index} className={`grid h-10 w-8 place-items-center rounded-control border bg-surface-card text-base font-semibold tabular-nums ${index === code.length ? "border-brand-primary" : "border-line"}`}>{code[index]}</span>)}
              </div>
            <input id="signup-code" className="absolute inset-0 h-full w-full cursor-text appearance-none rounded-control bg-transparent text-transparent caret-transparent focus-visible:outline-2 focus-visible:outline-brand-primary" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required
              disabled={verifying || sending} value={code} onChange={event => {
                const digits = event.target.value.replace(/\s/g, "");
                if (!/^\d{0,6}$/.test(digits)) return;
                setCode(digits);
                if (digits.length === 6) void verify(digits);
              }} />
            </div>
          </div>
          <Button type="submit" block loading={verifying} disabled={sending || code.length !== 6}>Verify code</Button>
        </form>
        <Button variant="outline" block loading={sending} disabled={verifying || cooldown > 0} onClick={() => void resend()}>
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </Button>
        <p role="status" aria-live="polite" className={status?.tone === "error" ? "text-sm font-medium text-danger" : "text-sm text-ink-muted"}>
          {status?.text}
        </p>
        <Link href="/sign-in" className="text-center font-semibold text-brand-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </div>
    </>
  );
}
