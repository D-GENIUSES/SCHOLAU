"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode } from "react";
import { StudentFeed } from "@/components/home/student-feed";
import { StreakFlame } from "@/components/icons/streak-flame";
import { LeaderboardChrome } from "@/components/leaderboard/leaderboard-chrome";
import { ShellFrame } from "@/components/shell/shell-frame";
import { Button } from "@/components/ui/button";
import { GuestBattles } from "./guest-battles";

const accountViews = {
  social: { title: "Social", description: "Sign in to find classmates and manage your friends." },
  profile: { title: "Profile", description: "Sign in to open your profile." },
  mock: { title: "Mock exams", description: "Sign in to try timed assessments and track your results." },
};

export function GuestExperience() {
  const params = useSearchParams();
  const view = params.get("view");
  let pathname = "/home";
  let content: ReactNode;

  switch (view) {
    case "study":
      pathname = "/study";
      content = <section className="account-prompt"><h1>Study</h1><p>Sign in to access your courses and start studying.</p><AccountLinks next={pathname} /></section>;
      break;
    case "classrooms":
      pathname = "/classrooms";
      content = <section className="account-prompt"><h1>Classes</h1><p>Sign in to join your classroom.</p><AccountLinks next={pathname} /></section>;
      break;
    case "battles":
      pathname = "/battles";
      content = <GuestBattles />;
      break;
    case "leaderboard":
      pathname = "/leaderboard";
      content = <GuestLeaderboard />;
      break;
    case "social":
    case "profile":
    case "mock": {
      pathname = view === "mock" ? "/home" : `/${view}`;
      const { title, description } = accountViews[view];
      content = <section className="account-prompt"><h1>{title}</h1><p>{description}</p><AccountLinks next={pathname} /></section>;
      break;
    }
    default:
      content = <div className="mx-auto grid w-full max-w-3xl gap-6"><StudentFeed /></div>;
  }

  return <ShellFrame guest pathname={pathname} guestControls={<GuestControls next={pathname} />}>{content}</ShellFrame>;
}

function GuestLeaderboard() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <LeaderboardChrome />
      <section className="rounded-card border border-line bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Current student standings</h2>
        <p className="mt-2 text-sm text-ink-muted">The leaderboard uses students’ earned XP. Guest mode does not display live student standings or sample names.</p>
        <p className="mt-2 text-sm text-ink-muted">Create an account to take part.</p>
      </section>
      <AccountLinks next="/leaderboard" />
    </div>
  );
}

function AccountLinks({ next }: { next: string }) {
  const destination = encodeURIComponent(next);
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <Button asChild><Link href={`/sign-up?next=${destination}`}>Create account</Link></Button>
      <Button asChild variant="outline"><Link href={`/sign-in?next=${destination}`}>Sign in</Link></Button>
    </div>
  );
}

function GuestControls({ next }: { next: string }) {
  const destination = encodeURIComponent(next);
  return (
    <>
      <span className="grid size-9 shrink-0 place-items-center" aria-hidden><StreakFlame active size={23} /></span>
      <Button asChild size="sm">
        <Link href={`/sign-in?next=${destination}`}>Sign in</Link>
      </Button>
    </>
  );
}
