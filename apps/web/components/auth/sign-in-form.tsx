"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { type SignInInput, signInSchema } from "@scholau/core";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { safeNext } from "@/lib/utils";
import { authErrorMessage, isEmailNotConfirmed } from "./auth-errors";
import { Headphones, ChevronLeft } from "lucide-react";
import { GoogleSignIn } from "./google-sign-in";
import { authHref, type AuthContext } from "./auth-navigation";

type SignInError = { kind: "unconfirmed"; email: string } | { kind: "message"; message: string };

export function SignInForm({ next, context }: { next?: string; context?: AuthContext }) {
  const router = useRouter();
  const [error, setError] = useState<SignInError | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const form = useForm<SignInInput>({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const { error: authError } = await getBrowserSupabase().auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });
      if (authError) {
        setError(isEmailNotConfirmed(authError) ? { kind: "unconfirmed", email: values.email } : { kind: "message", message: authErrorMessage(authError) });
        return;
      }
      setRedirecting(true);
      router.replace(safeNext(next, "/auth/continue"));
      router.refresh();
    } catch {
      setRedirecting(false);
      setError({ kind: "message", message: "Sign-in could not be completed. Check your connection and try again." });
    }
  });

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link href="/home" aria-label="Back to ScholAu" className="grid h-9 w-9 place-items-center rounded-full bg-surface-page"><ChevronLeft size={18} /></Link>
        <h1 className="text-sm font-semibold">Login</h1>
        <Link href="/privacy#contact" className="fixed right-5 top-5 z-30 flex h-9 items-center gap-1.5 rounded-control border border-line bg-white px-2.5 text-xs sm:right-6 sm:top-6"><Headphones size={16} />Support</Link>
      </div>
      <div className="flex flex-col gap-4">
        {error?.kind === "unconfirmed" ? (
          <Alert tone="warning" role="alert" title="Confirm your email first">
            Verify your email to finish signing up.{" "}
            <Link href={`/verify?email=${encodeURIComponent(error.email)}`} className="font-semibold text-brand-primary underline">
              Enter or request a verification code
            </Link>
          </Alert>
        ) : null}
        {error?.kind === "message" ? (
          <Alert tone="error" role="alert">
            {error.message}
          </Alert>
        ) : null}

        <form onSubmit={onSubmit} noValidate className="auth-form !flex !flex-col min-h-[55svh] [&_label]:text-xs [&_input]:min-h-11">
          <GoogleSignIn mode="sign-in" next={next} label="Sign in with Google" />
          <div className="flex items-center gap-3 py-2 text-xs text-ink-muted"><span className="h-px flex-1 bg-line" />Or<span className="h-px flex-1 bg-line" /></div>
          <Field id="sign-in-email" label="Email" error={errors.email?.message}>
            <Input type="email" autoComplete="email" inputMode="email" placeholder="Enter email address" {...form.register("email")} />
          </Field>
          <Field id="sign-in-password" label="Password" error={errors.password?.message}>
            <PasswordInput placeholder="Enter your password" autoComplete="current-password" {...form.register("password")} />
          </Field>
          <Link href="/recover" className="self-start text-sm font-semibold text-brand-primary underline-offset-4 hover:underline">
            Forgot password?
          </Link>
          <Button className="mt-auto" type="submit" block loading={isSubmitting || redirecting}>
            Sign in
          </Button>
        </form>

        <p className="text-center text-xs text-ink-muted">
          New to ScholAu?{" "}
          <Link href={authHref("/sign-up", context)} className="font-semibold text-brand-primary underline-offset-4 hover:underline">
            Create account
          </Link>
        </p>
      </div>
    </>
  );
}
