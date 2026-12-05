import Link from "next/link";
import { Mail, Headphones, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authHref, type AuthContext } from "./auth-navigation";
import { GoogleSignIn } from "./google-sign-in";

export function AuthMethodOptions({ mode, context }: { mode: "sign-in" | "sign-up"; context: AuthContext }) {
  const signup = mode === "sign-up";
  const action = signup ? "Sign up" : "Sign in";
  return <div className="auth-method-options flex min-h-[65svh] flex-col">
    <div className="mb-6 flex items-center justify-between gap-3">
      <Link href={signup ? "/sign-up" : "/home"} aria-label="Back" className="grid h-9 w-9 place-items-center rounded-full bg-surface-page"><ChevronLeft size={18} /></Link>
      <h1 className="text-sm font-semibold">{signup ? "Create Account" : "Login"}</h1>
      <Link href="/privacy#contact" className="fixed right-5 top-5 z-30 flex h-9 items-center gap-1.5 rounded-control border border-line bg-white px-2.5 text-xs sm:right-6 sm:top-6"><Headphones size={16} />Support</Link>
    </div>
    <div className="auth-method-buttons">
      <Button asChild block size="sm"><Link href={authHref(signup ? "/sign-up" : "/sign-in", context, { role: signup ? "student" : undefined, method: "email" })}><Mail aria-hidden="true" />{action} with email</Link></Button>
      <GoogleSignIn next={context.next} mode={mode} label={`${action} with Google`} />
    </div>
    <p className="auth-method-switch !mt-auto pt-8">{signup ? "Already have an account?" : "New to ScholAu?"} <Link href={authHref(signup ? "/sign-in" : "/sign-up", context)}>{signup ? "Sign in" : "Create account"}</Link></p>
  </div>;
}
