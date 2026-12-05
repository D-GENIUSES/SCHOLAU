"use client";
import Link from "next/link";
import { useState } from "react";
import { useEffect } from "react";
import { ArrowRight, BookOpen, ChevronRight, ClipboardList, FileText, Gift, Layers, MessageCircle, Music2, Play, Plus, ListChecks } from "lucide-react";
import { useLesson } from "@scholau/api/react";
import type { HomeSummary, Lesson } from "@scholau/api";
import { ReportDialog } from "@/components/report-dialog";

type Kind = "Task" | "Countdown";
type Entry = { title: string; date: string; kind: Kind };
function localDate() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}

function spokenOverview(lesson: Lesson) {
  const content = lesson.blocks.flatMap((block) => {
    switch (block.type) {
      case "paragraph":
      case "heading":
        return [block.text];
      case "list":
        return block.items;
      case "callout":
        return [block.title, block.text].filter(Boolean);
      case "worked_example":
        return [block.title, block.problem, ...block.steps.map((step) => step.explanation)];
      case "checkpoint":
        return [block.question, block.explanation];
      default:
        return [];
    }
  }).join(" ").replace(/\s+/g, " ").trim();
  const text = `${lesson.title}. ${lesson.objective}. ${content}`.replace(/\s+/g, " ").trim();
  if (text.length <= 850) return text;
  const excerpt = text.slice(0, 850);
  const lastSentence = excerpt.lastIndexOf(". ");
  return `${excerpt.slice(0, lastSentence > 500 ? lastSentence + 1 : excerpt.lastIndexOf(" "))}…`;
}

export function StudentFeed({ summary, owner }: { summary?: HomeSummary; owner?: string }) {
  const courses = summary?.enrolled_courses ?? [];
  const [selected, select] = useState("");
  const resume = summary?.continue_learning;
  const course = courses.find(c => c.offering_id === selected) ?? courses.find(c => c.offering_id === resume?.offering_id) ?? courses[0];
  const lesson = resume && course?.offering_id === resume.offering_id ? resume : null;
  const href = course ? `/study/courses/${course.offering_id}` : summary ? "/onboarding/courses" : "/courses";
  const name = summary?.display_name?.trim().split(/\s+/)[0] || "there";
  const [kind, choose] = useState<Kind | null>(null);
  const key = "scholau:planner:" + (owner ?? "guest");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [supportOpen, setSupportOpen] = useState(false);
  const [shareNotice, setShareNotice] = useState("");
  const today = localDate();
  const todays = entries.filter(e => e.date === today);
  return <section ref={node => {
    if (node && loadedKey !== key) {
      try { const saved = JSON.parse(localStorage.getItem(key) ?? "[]"); setEntries(Array.isArray(saved) ? saved.filter(e => e && typeof e.title === "string" && typeof e.date === "string") : []); } catch { setEntries([]); }
      setLoadedKey(key);
    }
  }} className="student-feed grid gap-4">
    <header data-tour="home" className="flex items-center justify-between">
      <Link className="flex items-center gap-2 font-semibold" href={summary ? "/profile" : "/home?view=profile"}><span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-brand-primary text-lg font-semibold text-white">{name.slice(0, 1).toUpperCase()}</span>Hey, {name}</Link>
    </header>
    <section className="student-continue grid min-w-0 gap-3">
      <div className="flex items-center justify-between"><h1 className="font-semibold">{summary ? "Continue studying" : "Explore ScholAu"}</h1><Link className="inline-flex items-center gap-1 text-sm font-semibold text-brand-primary" href={summary ? "/study" : "/courses"}>See all <ChevronRight size={16}/></Link></div>
      {courses.length > 0 && <div className="student-course-picker flex gap-2 overflow-x-auto pb-1">{courses.map(c => <button type="button" key={c.offering_id} aria-pressed={course?.offering_id === c.offering_id} onClick={() => select(c.offering_id)} className="student-course-chip shrink-0 rounded-full border border-line bg-white px-4 text-xs font-medium aria-pressed:border-brand-primary aria-pressed:text-brand-primary">{c.code}</button>)}</div>}
      <div data-tour={course ? "has-course" : undefined} className="student-course-card grid gap-4 rounded-card border border-line bg-surface-tint p-4">
        <div data-tour="course" className="flex min-w-0 items-center gap-3">
          <span className="student-course-icon grid shrink-0 place-items-center rounded-control border border-line bg-white text-brand-primary"><FileText size={24}/></span>
          <div className="min-w-0 flex-1">
            <strong className="block truncate">{course?.title || (summary ? "Choose your courses" : "Explore course samples")}</strong>
            {course && <><p className="mt-1 text-xs text-ink-muted">{course.lessons_completed} of {course.lessons_total} lessons completed</p><progress aria-label="Course progress" className="student-course-progress mt-2 w-full accent-brand-primary" value={course.lessons_completed} max={course.lessons_total || 1}/></>}
          </div>
        </div>
        <nav data-tour="practice" className="student-course-actions flex gap-2 overflow-x-auto" aria-label="Course shortcuts">
          <Link className="student-course-action student-course-action-primary" href={href}><Play size={15} fill="currentColor"/>{lesson ? "Continue" : course ? "Open course" : "Browse courses"}</Link>
          {course && <>
            <Link className="student-course-action" href={`/study/courses/${course.offering_id}/flashcards`}><Layers size={16}/><span>Flashcards</span></Link>
            <Link className="student-course-action" href={`/study/courses/${course.offering_id}/assessments`}><ClipboardList size={16}/><span>Quiz</span></Link>
            <Link className="student-course-action" href={`/study/courses/${course.offering_id}/assessments?tab=mock`}><BookOpen size={16}/><span>Mock exam</span></Link>
            <Link className="student-course-action" href={`/study/courses/${course.offering_id}/past-questions`}><ListChecks size={16}/><span>Past Questions</span></Link>
          </>}
        </nav>
      </div>
    </section>
    <section id="plan-your-day" className="rounded-card border border-line bg-white p-4">
      <h2 className="font-semibold">Plan your day</h2><p suppressHydrationWarning className="text-xs text-ink-muted">{new Date().toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}</p>
      {todays.length ? <ul className="my-4 grid gap-2">{todays.map((e,i)=><li key={i}><small>{e.kind}</small> · {e.title}</li>)}</ul> : <div className="grid justify-items-center gap-2 py-5 text-center"><span className="student-calendar-icon" aria-hidden="true">🗓️</span><strong className="text-sm">Nothing planned yet</strong><p className="text-xs text-ink-muted">Add a timetable, task or countdown.</p></div>}
      <div className="flex flex-wrap justify-center gap-2">{(["Timetable","Task","Countdown"] as const).map(k=>k === "Timetable" ? <Link key={k} href="/timetable" className="inline-flex items-center gap-1 rounded-full border border-brand-primary px-3 py-2 text-xs text-brand-primary"><Plus size={13}/>{k}</Link> : <button key={k} type="button" onClick={()=>choose(k)} className="inline-flex items-center gap-1 rounded-full border border-brand-primary px-3 py-2 text-xs text-brand-primary"><Plus size={13}/>{k}</button>)}</div>
      {kind && <form key={kind} className="mt-4 grid gap-2" onSubmit={event=>{
        event.preventDefault(); const data = new FormData(event.currentTarget); const title = String(data.get("title")).trim(); if (!title) return;
        const next = [...entries,{title,date:String(data.get("date")),kind}];
        try { localStorage.setItem(key,JSON.stringify(next)); setEntries(next); setError(""); choose(null); } catch { setError("Could not save on this device."); }
      }}><label>{kind} title<input required name="title" className="block w-full rounded-control border p-2"/></label><label>Date<input required name="date" type="date" defaultValue={today} className="block rounded-control border p-2"/></label><div className="flex gap-4"><button className="font-semibold text-brand-primary">Save</button><button type="button" onClick={()=>choose(null)}>Cancel</button></div>{error && <p role="alert">{error}</p>}</form>}
      {entries.some(e=>e.date!==today) && <details className="mt-3 text-sm"><summary>Other dates</summary>{entries.filter(e=>e.date!==today).map((e,i)=><p key={i}>{e.date} · {e.kind} · {e.title}</p>)}</details>}
    </section>
    <section className="student-home-extras" aria-label="More from ScholAu">
      <AudioExplainer lessonId={lesson?.lesson_id} fallbackHref={href} />
      <div className="student-home-action-grid">
        <button type="button" className="student-home-action student-home-action-invite" onClick={async () => {
          setShareNotice("");
          const inviteUrl = `${window.location.origin}/sign-up`;
          try {
            if (navigator.share) {
              await navigator.share({ title: "Join me on ScholAu", text: "Study with me on ScholAu.", url: inviteUrl });
            } else {
              await navigator.clipboard.writeText(inviteUrl);
              setShareNotice("Your invite link has been copied.");
            }
          } catch (shareError) {
            if (shareError instanceof DOMException && shareError.name === "AbortError") return;
            setShareNotice(`Sharing is unavailable. Send this link instead: ${inviteUrl}`);
          }
        }}>
          <span className="student-home-action-icon student-home-action-gift"><Gift size={26}/></span>
          <ArrowRight className="student-home-action-arrow" size={20}/>
          <strong>Invite friends</strong>
          <span>Share ScholAu with your friends.</span>
        </button>
        {summary ? (
          <button type="button" className="student-home-action student-home-action-support" onClick={() => setSupportOpen(true)}>
            <span className="student-home-action-icon student-home-action-chat"><MessageCircle size={22} fill="currentColor"/></span>
            <ArrowRight className="student-home-action-arrow" size={20}/>
            <strong>Get help</strong>
            <span>Contact our support team.</span>
          </button>
        ) : (
          <Link className="student-home-action student-home-action-support" href="/privacy#contact">
            <span className="student-home-action-icon student-home-action-chat"><MessageCircle size={22} fill="currentColor"/></span>
            <ArrowRight className="student-home-action-arrow" size={20}/>
            <strong>Get help</strong>
            <span>Contact our support team.</span>
          </Link>
        )}
      </div>
      {shareNotice && <p className="text-center text-xs text-ink-muted" role="status">{shareNotice}</p>}
      {summary ? <ReportDialog controlledOpen={supportOpen} onControlledOpenChange={setSupportOpen} targetType="technical" triggerLabel="Contact support" title="Contact support" /> : null}
    </section>
  </section>;
}

function AudioExplainer({ lessonId, fallbackHref }: { lessonId?: string; fallbackHref: string }) {
  const lesson = useLesson(lessonId);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => () => {
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }, []);

  function toggleAudio() {
    setNotice("");
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (lesson.isPending) {
      setNotice("Your lesson is loading. Try again in a moment.");
      return;
    }
    if (lesson.isError || !lesson.data) {
      setNotice("We couldn't load this lesson. Open it and try again.");
      return;
    }
    if (!("speechSynthesis" in window)) {
      setNotice("Audio playback isn't available in this browser.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(spokenOverview(lesson.data));
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setNotice("Audio playback couldn't be completed. Please try again.");
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  return (
    <article className="student-audio-card">
      <div className="student-audio-label"><span>GET THE MOST OUT OF SCHOLAU</span></div>
      <div className="student-audio-main">
        <span className="student-audio-icon"><Music2 size={26} fill="currentColor"/></span>
        <div className="student-audio-copy">
          <h2>Listen to an audio explainer</h2>
          <p>A quick spoken summary of your material.</p>
        </div>
        {lessonId ? (
          <button type="button" className="student-audio-try" onClick={toggleAudio}>
            {speaking ? "Stop" : "Try"} <ArrowRight size={17}/>
          </button>
        ) : (
          <Link className="student-audio-try" href={fallbackHref}>Try <ArrowRight size={17}/></Link>
        )}
      </div>
      {notice ? <p className="student-audio-notice" role="status">{notice}</p> : null}
      <Link className="student-audio-all" href="/study">See all <ChevronRight size={16}/></Link>
    </article>
  );
}
