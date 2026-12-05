"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ChevronRight, ClipboardList, Coffee, ListChecks, Timer, Trophy } from "lucide-react";

const CourseQuizzes = dynamic(
  () => import("@/components/lecturer-quizzes/course-quizzes").then((m) => m.CourseQuizzes),
  { loading: () => <p className="text-sm text-ink-muted" role="status">Loading class quizzes…</p> },
);
import { type CourseAssessment, type CourseOverview, type LecturerQuizList, isApiError } from "@scholau/api";
import { useCourseQuizzes, useStartAttempt, useStartTopicQuiz, useTopicQuizOptions } from "@scholau/api/react";
import { ASSESSMENT_XP_COPY, formatDuration, pluralize } from "@scholau/core";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { ErrorState, InlineError } from "@/components/ui/states";
import { ConfirmDialog } from "@/components/ui/dialog";
import { api as challengeApi, Failure, Paging } from "@/components/challenges/course-challenges";
import { useAnalytics } from "@/lib/analytics";
import styles from "./course-assessments.module.css";

const tabs = [
  { id: "quiz", label: "Topic Quiz", icon: ListChecks },
  { id: "mock", label: "Mock Exam", icon: Timer },
  { id: "challenges", label: "Challenges", icon: Trophy },
  { id: "class-quizzes", label: "Class Quizzes", icon: ClipboardList },
] as const;

export function CourseAssessments({
  data, initialTab, initialQuizList, quizListError,
}: {
  data: CourseOverview;
  initialTab?: (typeof tabs)[number]["id"];
  initialQuizList?: LecturerQuizList;
  quizListError?: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [requested, setRequested] = useState("20");
  const [chosenMock, setChosenMock] = useState("");
  const active = tabs.find(item => item.id === initialTab);
  const base = `/study/courses/${data.offering_id}/assessments`;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.back} href={active ? base : `/study/courses/${data.offering_id}`} aria-label={active ? "Back to assessments" : "Back to course"}>
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <h1>{data.course.code} {active?.label ?? "Assessments"}</h1>
      </header>
      {quizListError?.startsWith("FORBIDDEN") ? <p className={styles.notice} role="status">Enroll in this course to see class quizzes. Topic quizzes may still be available.</p> : null}
      {!active || active.id !== "class-quizzes" ? <ClassQuizBanner offeringId={data.offering_id} initialQuizList={initialQuizList} href={`${base}?tab=class-quizzes`} /> : null}
      {!active ? (
        <nav aria-label="Assessment types">
          <ul className={styles.menu}>
            {tabs.map(({ id, label, icon: Icon }) => <li key={id}>
              <Link className={styles.card} href={`${base}?tab=${id}`}>
                <span className={styles.icon}><Icon size={18} strokeWidth={1.6} aria-hidden /></span>
                <span>{label}</span><ChevronRight className={styles.chevron} size={20} aria-hidden />
              </Link>
            </li>)}
          </ul>
        </nav>
      ) : (
        <section className={styles.panel} aria-label={active.label}>
          {active.id === "quiz" ? <TopicQuiz data={data} selected={selected} setSelected={setSelected} requested={requested} setRequested={setRequested} />
            : active.id === "mock" ? <MockExam assessments={data.assessments.filter(a => a.kind === "mock")} chosen={chosenMock} setChosen={setChosenMock} />
              : active.id === "challenges" ? <CompactChallenges offeringId={data.offering_id} />
                : <CourseQuizzes offering={data.offering_id} initialList={initialQuizList} compact />}
        </section>
      )}
    </div>
  );
}

function ClassQuizBanner({ offeringId, initialQuizList, href }: {
  offeringId: string;
  initialQuizList?: LecturerQuizList;
  href: string;
}) {
  const list = useCourseQuizzes(offeringId, 0, initialQuizList);
  const visible = (list.data?.items ?? []).filter(q => q.state === "open" || q.state === "upcoming" || q.state === "closed");
  if (!list.isSuccess || !visible.length) return null;
  const openCount = visible.filter(q => q.state === "open").length;
  return <Link className={styles.noticeLink} href={href}>
    <ClipboardList size={16} aria-hidden />
    <span>{openCount ? `${pluralize(openCount, "class quiz")} open now` : `${pluralize(visible.length, "class quiz")} available`}</span>
    <ChevronRight size={16} aria-hidden />
  </Link>;
}

function ActiveAttempt({ error }: { error: unknown }) {
  const attemptId = isApiError(error, "ATTEMPT_ACTIVE") ? error.field_errors?.attempt_id : null;
  return typeof attemptId === "string" ? <Button asChild variant="secondary" size="sm"><Link href={`/attempts/${attemptId}`}>Resume current attempt</Link></Button> : null;
}

function TopicQuiz({ data, selected, setSelected, requested, setRequested }: {
  data: CourseOverview;
  selected: string[];
  setSelected: (value: string[]) => void;
  requested: string;
  setRequested: (value: string) => void;
}) {
  const options = useTopicQuizOptions(data.offering_id);
  const start = useStartTopicQuiz();
  const router = useRouter();
  const analytics = useAnalytics();
  const topics = options.data?.topics ?? [];
  const modules = new Map<string, typeof topics>();
  for (const topic of topics) {
    const key = topic.module_id ?? topic.module_title;
    const group = modules.get(key) ?? [];
    group.push(topic);
    modules.set(key, group);
  }
  const courseTopics = topics.filter(topic => topic.question_count > 0).map(topic => topic.lesson_id);
  const available = topics.filter(t => selected.includes(t.lesson_id) && t.question_count > 0);
  const poolSize = available.reduce((sum, t) => sum + t.question_count, 0);
  const max = Math.min(100, poolSize);
  const count = Number(requested);
  const valid = selected.length > 0 && selected.length <= 30 && available.length === selected.length && Number.isInteger(count) && count >= selected.length && count <= max;
  const reviews = data.assessments.filter(a => a.kind === "review");

  function updateSelection(next: string[]) {
    setSelected(next);
    const total = topics.filter(topic => next.includes(topic.lesson_id)).reduce((sum, topic) => sum + topic.question_count, 0);
    setRequested(String(Math.min(Math.max(20, next.length), total, 100)));
  }

  function renderLesson(topic: (typeof topics)[number]) {
    const checked = selected.includes(topic.lesson_id);
    return (
      <label key={topic.lesson_id} className="flex min-h-11 min-w-0 items-center gap-2.5 py-2 text-sm">
        <input type="checkbox" className="size-4 shrink-0 accent-brand-primary" checked={checked}
          disabled={topic.question_count === 0 || (selected.length >= 30 && !checked)}
          onChange={event => updateSelection(event.target.checked ? [...selected, topic.lesson_id] : selected.filter(id => id !== topic.lesson_id))} />
        <span className={`min-w-0 break-words ${topic.question_count === 0 ? "text-ink-muted" : ""}`}>{topic.title}</span>
        <span className="ml-auto shrink-0 text-xs text-ink-muted">{topic.question_count ? pluralize(topic.question_count, "question") : "Coming soon"}</span>
      </label>
    );
  }

  const begin = () => {
    if (!valid) return;
    start.mutate({ offeringId: data.offering_id, lessonIds: selected, questionCount: count }, {
      onSuccess: attempt => {
        analytics.track({ name: "attempt_started", assessment_kind: attempt.kind, attempt_id: attempt.attempt_id });
        router.push(`/attempts/${attempt.attempt_id}`);
      },
    });
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Your topics</h2>
        <div className="flex items-center gap-3">
          <span aria-live="polite" className="text-xs text-ink-muted">{selected.length} selected</span>
          {courseTopics.length > 1 && courseTopics.length <= 30 ? (
            <Button type="button" size="sm" variant="outline" disabled={start.isPending}
              onClick={() => updateSelection(available.length === courseTopics.length ? [] : courseTopics)}>
              {available.length === courseTopics.length ? "Clear selection" : "Select all available topics"}
            </Button>
          ) : null}
        </div>
      </div>
      {options.isPending ? <p role="status" className="text-sm text-ink-muted">Loading topics…</p> : options.isError ? <ErrorState error={options.error} onRetry={() => void options.refetch()} /> : topics.length === 0 ? <p className="text-sm text-ink-muted">Topics will appear here when your course content is ready.</p> : (
        <fieldset disabled={start.isPending} className="grid min-w-0 items-start gap-2">
          <legend className="sr-only">Choose up to 30 topics to practise</legend>
          {[...modules].map(([key, group]) => {
            const first = group[0];
            if (!first) return null;
            if (group.length === 1) return renderLesson(first);
            const ids = group.filter(topic => topic.question_count > 0).map(topic => topic.lesson_id);
            const picked = ids.filter(id => selected.includes(id)).length;
            const allPicked = ids.length > 0 && picked === ids.length;
            const total = group.reduce((sum, topic) => sum + topic.question_count, 0);
            return (
              <details key={key} className="min-w-0 rounded-control border border-line px-3">
                <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-brand-primary">
                  {first.module_title}
                  <span className="ml-2 text-xs font-normal text-ink-muted">
                    {total ? pluralize(total, "question") : "Coming soon"}{picked ? ` · ${picked} selected` : ""}
                  </span>
                </summary>
                <div className="border-t border-line pb-2">
                  {ids.length > 1 ? (
                    <Button type="button" size="sm" variant="ghost" disabled={!allPicked && selected.length - picked + ids.length > 30}
                      onClick={() => updateSelection(allPicked ? selected.filter(id => !ids.includes(id)) : [...new Set([...selected, ...ids])])}>
                      {allPicked ? "Clear module selection" : "Select all in module"}
                    </Button>
                  ) : null}
                  {group.map(renderLesson)}
                </div>
              </details>
            );
          })}
        </fieldset>
      )}
      {options.data?.active_attempt_id ? <Button asChild size="sm" variant="secondary"><Link href={`/attempts/${options.data.active_attempt_id}`}>Resume your quiz</Link></Button> : null}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <label htmlFor="quiz-count" className="flex items-center gap-2 text-xs text-ink-muted">Questions
          <Input id="quiz-count" type="number" inputMode="numeric" min={Math.max(1, selected.length)} max={max || 100} step={1} value={requested} onChange={e => setRequested(e.target.value)} disabled={!poolSize || start.isPending} className="w-16" aria-describedby="quiz-count-hint" />
        </label>
        <span className="hidden items-center gap-1 text-xs text-ink-muted sm:inline-flex"><Coffee className="size-3.5" aria-hidden />No time limit</span>
        <Button size="sm" className="ml-auto" loading={start.isPending} disabled={!valid || Boolean(options.data?.active_attempt_id)} onClick={begin}>Start quiz <ArrowRight aria-hidden /></Button>
      </div>
      <p id="quiz-count-hint" className="text-xs text-ink-muted">{selected.length ? `Choose ${selected.length}–${max} questions. Every selected topic is included.` : "Select topics to build your quiz."} Results and explanations appear after submission.</p>
      <p className="text-xs text-ink-muted">{ASSESSMENT_XP_COPY.practice}</p>
      <InlineError error={start.error} /><ActiveAttempt error={start.error} />
      {reviews.length > 0 ? <details className="border-t border-line pt-3"><summary className="cursor-pointer text-xs font-semibold text-ink-muted">Topic checks</summary><ul className="mt-2 divide-y divide-line">{reviews.map(a => <li key={a.assessment_version_id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 break-words text-sm">{a.title}</span><Button asChild size="sm" variant="ghost"><Link href={a.active_attempt_id ? `/attempts/${a.active_attempt_id}` : `/study/assessments/${a.assessment_version_id}?offering=${data.offering_id}`}>{a.active_attempt_id ? "Resume" : "Open"}</Link></Button></li>)}</ul></details> : null}
    </div>
  );
}

function MockExam({ assessments, chosen, setChosen }: {
  assessments: CourseAssessment[];
  chosen: string;
  setChosen: (value: string) => void;
}) {
  const assessment = assessments.find(a => a.assessment_version_id === chosen) ?? assessments[0];
  return !assessment ? <p className="text-sm text-ink-muted">Mock exams will appear here when questions are ready.</p> : (
    <div className="space-y-4">
      {assessments.length > 1 ? <label className="block space-y-1 text-xs text-ink-muted">Exam<NativeSelect value={assessment.assessment_version_id} onChange={e => setChosen(e.target.value)}>{assessments.map(a => <option key={a.assessment_version_id} value={a.assessment_version_id}>{a.title}</option>)}</NativeSelect></label> : null}
      <MockSession key={assessment.assessment_version_id} assessment={assessment} />
    </div>
  );
}

function MockSession({ assessment: a }: { assessment: CourseAssessment }) {
  const router = useRouter();
  const analytics = useAnalytics();
  const start = useStartAttempt();
  const [confirm, setConfirm] = useState(false);
  const count = Math.min(50, a.question_count);
  const duration = a.duration_seconds === null ? 3600 : Math.min(14400, Math.max(60, Math.ceil(a.duration_seconds / 60) * 60));
  const begin = () => start.mutate({ assessmentVersionId: a.assessment_version_id, questionCount: count, durationSeconds: duration }, {
    onSuccess: attempt => {
      analytics.track({ name: "attempt_started", assessment_kind: attempt.kind, attempt_id: attempt.attempt_id });
      router.push(`/attempts/${attempt.attempt_id}`);
    },
  });
  return (
    <>
      <div><h2 className="text-sm font-semibold">{a.title}</h2><p className="mt-1 text-sm text-ink-muted">A timed practice exam. Results after submission.</p></div>
      <p className="text-xs text-ink-muted">{ASSESSMENT_XP_COPY.mock}</p>
      <div className="my-4 flex flex-wrap gap-x-6 gap-y-2 text-sm"><span>{pluralize(count, "question")}</span><span className="inline-flex items-center gap-1.5"><Timer className="size-4 text-ink-muted" aria-hidden />{formatDuration(duration)}</span></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"><p className="text-xs text-ink-muted">The timer keeps running if you leave.</p>{a.active_attempt_id ? <Button asChild size="sm"><Link href={`/attempts/${a.active_attempt_id}`}>Resume exam</Link></Button> : <Button size="sm" onClick={() => setConfirm(true)}>Start mock exam <ArrowRight aria-hidden /></Button>}</div>
      <InlineError error={start.error} /><ActiveAttempt error={start.error} />
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Start the timer?" description={`${pluralize(count, "question")} · ${formatDuration(duration)}. The timer starts now and keeps running if you leave.`} confirmLabel="Start exam" onConfirm={begin} loading={start.isPending}><InlineError error={start.error} /><ActiveAttempt error={start.error} /></ConfirmDialog>
    </>
  );
}

function CompactChallenges({ offeringId }: { offeringId: string }) {
  const [offset, setOffset] = useState(0);
  const query = useQuery({ queryKey: ["course-challenges", offeringId, offset], queryFn: () => challengeApi().list(offeringId, offset), staleTime: 60_000, refetchInterval: 30_000 });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">From your lecturers</h2>{query.data?.teacher ? <Button asChild size="sm" variant="secondary"><Link href={`/lecturer/courses/${offeringId}/challenges/new`}>Create challenge</Link></Button> : null}</div>
      <Failure error={query.error} retry={() => void query.refetch()} />
      {query.isPending ? <p role="status" className="text-sm text-ink-muted">Loading challenges…</p> : null}
      {query.data?.items.length === 0 ? <p className="text-sm text-ink-muted">Challenges from your lecturers will appear here.</p> : null}
      <ul className={styles.challengeList}>{query.data?.items.map(c => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words text-sm font-semibold">{c.title}</h3><Badge tone={c.state === "active" ? "brand" : "neutral"} className="px-2 py-0.5 capitalize">{c.state === "active" ? "Open" : c.state}</Badge></div><p className="mt-1 text-xs text-ink-muted">{pluralize(c.question_count, "question")} · {c.duration_minutes} min{c.starts_at ? ` · ${new Date(c.starts_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : ""}</p></div>
          <Button asChild size="sm" variant="outline"><Link href={`/challenges/${c.id}`}>{c.state === "active" ? "Open" : c.state === "finished" ? "Results" : "Details"}</Link></Button>
        </li>
      ))}</ul>
      {offset > 0 || query.data?.items.length === 20 ? <Paging offset={offset} hasMore={query.data?.items.length === 20} change={setOffset} /> : null}
    </div>
  );
}
