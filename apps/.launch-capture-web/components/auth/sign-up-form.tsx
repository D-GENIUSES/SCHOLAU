"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { signupRequest } from "@/lib/signup-request";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { type SignUpInput, signUpSchema, registrationAcademicMetadata } from "@scholau/core";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, PasswordInput } from "@/components/ui/input";
import { useAnalytics } from "@/lib/analytics";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { authErrorMessage } from "./auth-errors";
import { UniversitySelect } from "./university-select";
import { RegistrationStudyFields } from "./registration-study-fields";
import { Headphones, ChevronLeft } from "lucide-react";
import { GoogleSignIn } from "./google-sign-in";
import { RegistrationLegal, useRegistrationLegal } from "./registration-legal";
import { authHref, type AuthContext } from "./auth-navigation";
import { safeNext } from "@/lib/utils";

export function SignUpForm({ next, context }: { next?: string; context?: AuthContext }) {
  const legal = useRegistrationLegal();
  const analytics = useAnalytics();
  const [step, setStep] = useState<"account" | "studies">("account");
  const [error, setError] = useState<string | null>(null);

  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { username: "student_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16), email: "", password: "", universitySlug: "", faculty: "", department: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const nextStep = async () => {
    const legalError = legal.validate();
    if (legalError) { setError(legalError); return; }
    setError(null);
    if (await form.trigger(["username", "email", "password"], { shouldFocus: true })) setStep("studies");
  };

  const createAccount = form.handleSubmit(async (values) => {
    setError(null);
    const legalError = legal.validate();
    if (legalError) { setError(legalError); setStep("account"); return; }
    try {
    const { data: available, error: availabilityError } = await getBrowserSupabase().rpc("is_username_available_v1", { p_username: values.username });
    if (availabilityError) { setError("Could not check your username. Please try again."); return; }
    if (!available) {
      form.setError("username", { message: "That username already exists. Choose another." });
      form.setValue("username", "student_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16));
      setStep("account");
      return;
    }
    const destination = values.department.trim().toLowerCase() === "law" ? "/onboarding/courses" : safeNext(next, "/home");
    const { data, error: authError } = await signupRequest({
      email: values.email,
      password: values.password,
      options: {
        data: { username: values.username, display_name: values.username, ...registrationAcademicMetadata(values), ...legal.metadata() },
        emailRedirectTo: `${window.location.origin}/auth/confirm?${new URLSearchParams({ next: destination })}`,
      },
    });
    if (authError) {
      const check = await getBrowserSupabase().rpc("is_username_available_v1", { p_username: values.username });
      if (check.data === false) {
        form.setError("username", { message: "That username already exists. Choose another." });
        form.setValue("username", "student_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16));
        setStep("account");
      } else setError(authErrorMessage(authError));
      return;
    }
    if (!data.session && data.user?.identities?.length === 0) {
      window.location.assign("/sign-in?method=email&next=" + encodeURIComponent(safeNext(next, "/auth/continue")));
      return;
    }
    analytics.track({ name: "signup_completed" });
    window.location.replace(data.session ? destination : `/verify?${new URLSearchParams({ email: values.email, next: destination })}`);
    } catch {
      setError("Registration could not be confirmed. Check your email or try signing in before retrying.");
    }
  });


  return <>
    <div className="mb-5 flex items-center justify-between gap-3">
      <Link href={authHref("/sign-up", context)} aria-label="Back to account options" className="grid h-9 w-9 place-items-center rounded-full bg-surface-page"><ChevronLeft size={18} /></Link>
      <h1 className="text-sm font-semibold">{step === "account" ? "Create Account" : "Study details"}</h1>
      <Link href="/privacy#contact" className="fixed right-5 top-5 z-30 flex h-9 items-center gap-1.5 rounded-control border border-line bg-white px-2.5 text-xs sm:right-6 sm:top-6"><Headphones size={16} />Support</Link>
    </div>
    <div className="mb-6 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Registration progress" aria-valuemin={0} aria-valuemax={2} aria-valuenow={step === "account" ? 1 : 2}><div className={step === "account" ? "h-full w-1/2 bg-brand-primary" : "h-full w-full bg-brand-primary"} /></div>
    <form noValidate className="auth-form !flex !flex-col min-h-[60svh] [&_input]:min-h-11 [&_label]:text-xs" onSubmit={(event) => {
      if (step === "account") { event.preventDefault(); void nextStep(); }
      else void createAccount(event);
    }}>
      {error ? <Alert tone="error" role="alert">{error}</Alert> : null}
      {step === "account" ? <>
        <GoogleSignIn mode="sign-up" next={next} label="Sign up with Google" />
        <div className="flex items-center gap-3 py-2 text-xs text-ink-muted"><span className="h-px flex-1 bg-line" />Or<span className="h-px flex-1 bg-line" /></div>
        <Field id="sign-up-email" label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" placeholder="Enter email address" {...form.register("email")} />
        </Field>
        <Field id="sign-up-password" label="Password" hint="At least 8 characters." error={errors.password?.message}>
          <PasswordInput placeholder="Enter a password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        
        <div className="mt-auto pt-5"><RegistrationLegal legal={legal} /></div>
        <Button type="submit" block disabled={legal.loading}>Continue</Button>
      </> : <>
        <div className="grid gap-3 [&_input]:min-h-9 [&_select]:min-h-9 [&_input]:text-sm [&_select]:text-sm [&_input]:placeholder:text-xs [&_label]:text-xs">
        <Controller control={form.control} name="universitySlug" render={({ field }) =>
          <UniversitySelect value={field.value} onChange={value => {
            field.onChange(value); form.setValue("faculty", ""); form.setValue("department", ""); form.setValue("catalogProfile", undefined);
          }} onBlur={field.onBlur} inputRef={field.ref} error={errors.universitySlug?.message} />
        } />
        <RegistrationStudyFields form={form} />
        </div>
        <p className="text-xs leading-relaxed text-ink-muted">Your acceptance of the <Link href="/terms" className="underline">Terms of Use</Link> applies to this registration. <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
        <Button type="submit" block loading={isSubmitting}>Create account</Button>
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={() => { setError(null); setStep("account"); }}>Back</Button>
      </>}
      <p className="text-center text-sm text-ink-muted">Already have an account? <Link href={authHref("/sign-in", context)} className="font-semibold text-brand-primary underline-offset-4 hover:underline">Sign in</Link></p>
    </form>
  </>;
}
