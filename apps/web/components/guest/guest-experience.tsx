"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { StudentFeed } from "@/components/home/student-feed";
import { CourseSelector } from "@/components/home/course-selector";
import { StreakFlame } from "@/components/icons/streak-flame";
import { LeaderboardChrome } from "@/components/leaderboard/leaderboard-chrome";
import { ShellFrame } from "@/components/shell/shell-frame";
import { Button } from "@/components/ui/button";
import { GuestBattles } from "./guest-battles";
import { guestCourseOptions, guestCourses } from "./guest-content";

const accountViews = {
  social: { title: "Social", description: "Sign in to find classmates and manage your friends." },
  profile: { title: "Profile", description: "Sign in to open your profile." },
  mock: { title: "Mock exams", description: "Sign in to try timed assessments and track your results." },
};

export function GuestExperience() {
  const params = useSearchParams();
  const view = params.get("view");
  const course = guestCourses.find(({ id }) => id === params.get("course")) ?? guestCourses[0];
  let pathname = "/home";
  let content: ReactNode;

  switch (view) {
    case "study":
      pathname = "/study";
      content = <GuestHome course={course} />;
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
      content = <div className="mx-auto grid w-full max-w-3xl gap-6"><StudentFeed /><GuestCourseSamples /></div>;
  }

  return <ShellFrame guest pathname={pathname} guestControls={<GuestControls next={pathname} />}>{content}</ShellFrame>;
}

function GuestHome({ course }: { course: (typeof guestCourses)[number] }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="home-dashboard compact-home home-dashboard-course">
      <div className="home-course-focus">
        <p className="content-label">Guest preview</p>
        <CourseSelector
          preview
          courses={guestCourseOptions}
          selectedId={course.id}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onSelect={(id) => window.history.replaceState(null, "", `/home?view=study&course=${encodeURIComponent(id)}`)}
        />
        <header className="home-course-heading"><h1>{course.code}: {course.title}</h1></header>
        <p>{course.description}</p>
        <p>{course.topics} topics · {course.lessons} lessons · {course.questions} practice questions</p>
        <p>These public samples are available to read without an account. Practice questions include answer explanations.</p>
        <Button asChild><Link href={`/courses/${course.id}`}>Open {course.code} course sample</Link></Button>
      </div>
    </div>
  );
}

function GuestCourseSamples() {
  return (
    <section aria-labelledby="guest-course-samples-title" className="rounded-card border border-line bg-white p-4 sm:p-6">
      <h2 id="guest-course-samples-title" className="text-lg font-semibold">Free Adeleke University course samples</h2>
      <p className="mt-2 text-sm text-ink-muted">Browse public study notes and practice questions for statistics, probability, statistical inference, and biology. The questions are for practice and are not past examination papers.</p>
      <ul className="course-list sample-course-grid mt-4">
        {guestCourses.map((course) => (
          <li key={course.id}>
            <Link href={`/courses/${course.id}`} className="course-row">
              <span className="course-info">
                <strong>{course.code}</strong>
                <small>{course.title}</small>
                <span className="course-preview-label">{course.topics} topics · {course.lessons} lessons · {course.questions} practice questions</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function GuestLeaderboard() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <LeaderboardChrome />
      <section className="rounded-card border border-line bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Current student standings</h2>
        <p className="mt-2 text-sm text-ink-muted">The leaderboard uses students’ earned XP. Guest mode does not display live student standings or sample names.</p>
        <p className="mt-2 text-sm text-ink-muted">Create an account to take part, or explore the public course samples first.</p>
      </section>
      <Link className="text-sm font-semibold text-brand-primary underline" href="/courses">Browse public course samples</Link>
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
