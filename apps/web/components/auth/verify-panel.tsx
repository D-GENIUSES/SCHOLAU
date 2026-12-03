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

const COOLDOWN_SECONDS = 60;

export function VerifyPanel({ email: initialEmail, lecturer = false, next }: { email?: string; lecturer?: boolean; next?: string }) {
  const [recipient, setRecipient] = useState(initialEmail);
  const [email, setEmail] = useState(initialEmail ?? "");
  const [code, setCode] = useState("");
  const busy = useRef(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const [changingEmail, setChangingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");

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
      setRecipient(parsed.data);
      setCooldown(COOLDOWN_SECONDS);
      setStatus({ tone: "ok", text: "We sent a new code. Check your inbox and use the latest code." });
    } catch {
      setStatus({ tone: "error", text: "The email could not be sent. Check your connection and try again." });
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const changeEmail = async () => {
    if (busy.current) return;
    const parsed = emailSchema.safeParse(newEmail);
    if (!parsed.success) {
      setStatus({ tone: "error", text: "Enter a valid email address." });
      return;
    }
    busy.current = true;
    setSending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/signup/email", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: parsed.data, currentEmail: email }),
      });
      const result = await response.json();
      if (result.email) {
        setEmail(result.email);
        setRecipient(result.email);
        setCode("");
        setChangingEmail(false);
        const url = new URL(window.location.href);
        url.searchParams.set("email", result.email);
        window.history.replaceState(null, "", url);
      }
      if (result.error || !response.ok) {
        setStatus({ tone: "error", text: result.error || "Please try again." });
        return;
      }
      setCooldown(COOLDOWN_SECONDS);
      setStatus({ tone: "ok", text: "We sent a code to your updated email." });
    } catch {
      setStatus({ tone: "error", text: "Check your connection and try again." });
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  if (!recipient) return <>
    <AuthHeading title="Get a verification code" description="Enter the email you used to sign up." />
    <form className="grid gap-3" onSubmit={event => { event.preventDefault(); void resend(); }}>
      <Field id="verify-email" label="Email">
        <Input type="email" autoComplete="email" required disabled={sending} value={email} onChange={event => setEmail(event.target.value)} />
      </Field>
      <Button type="submit" block loading={sending}>Send code</Button>
      <p role="status" className="text-sm text-danger">{status?.text}</p>
      <Link href="/sign-in?method=email" className="text-center text-sm font-semibold text-brand-primary">Sign in instead</Link>
    </form>
  </>;

  return (
    <>
      <AuthHeading
        title="Check your email"
        description={<>Enter the code sent to <strong className="break-all text-ink">{recipient}</strong>.</>}
      />
      <div className="flex flex-col gap-4">
        {changingEmail ? <form className="grid gap-3" onSubmit={event => { event.preventDefault(); void changeEmail(); }}>
          <Field id="corrected-email" label="Email">
            <Input type="email" autoComplete="email" required value={newEmail} disabled={sending} onChange={event => setNewEmail(event.target.value)} />
          </Field>
          <Button type="submit" block loading={sending}>Save email and send code</Button>
          <Button type="button" variant="ghost" disabled={sending} onClick={() => { setChangingEmail(false); setStatus(null); }}>Cancel</Button>
        </form> : <button type="button" className="self-start text-xs font-semibold text-brand-primary" disabled={sending || verifying} onClick={() => { setNewEmail(email); setChangingEmail(true); setCode(""); setStatus(null); }}>Change email</button>}
        {!changingEmail && <>

        <p className="text-ink-muted">
          Your code expires in 10 minutes.
          {lecturer ? " Your lecturer application still requires administrator approval." : null}
        </p>
        <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void verify(code); }}>
          <div>
            <label htmlFor="signup-code" className="mb-1.5 block text-xs font-semibold text-ink">Verification code</label>
            <div className="relative w-fit max-w-full">
              <div aria-hidden="true" className="pointer-events-none flex gap-2.5">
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
        </>}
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
