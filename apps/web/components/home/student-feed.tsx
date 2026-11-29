"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, BookOpen, CalendarDays, ChevronRight, Plus, UserRound } from "lucide-react";
import type { HomeSummary } from "@scholau/api";

type Kind = "Timetable" | "Task" | "Countdown";
type Entry = { title: string; date: string; kind: Kind };
function localDate() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}

export function StudentFeed({ summary, owner }: { summary?: HomeSummary; owner?: string }) {
  const courses = summary?.enrolled_courses ?? [];
  const [selected, select] = useState("");
  const resume = summary?.continue_learning;
  const course = courses.find(c => c.offering_id === selected) ?? courses.find(c => c.offering_id === resume?.offering_id) ?? courses[0];
  const lesson = resume && course?.offering_id === resume.offering_id ? resume : null;
  const href = lesson ? `/study/lessons/${lesson.lesson_id}` : course ? `/study/courses/${course.offering_id}` : summary ? "/onboarding/courses" : "/courses";
  const name = summary?.display_name?.trim().split(/\s+/)[0] || "there";
  const [kind, choose] = useState<Kind | null>(null);
  const key = "scholau:planner:" + (owner ?? "guest");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const today = localDate();
  const todays = entries.filter(e => e.date === today);
  return <section ref={node => {
    if (node && loadedKey !== key) {
      try { const saved = JSON.parse(localStorage.getItem(key) ?? "[]"); setEntries(Array.isArray(saved) ? saved.filter(e => e && typeof e.title === "string" && typeof e.date === "string") : []); } catch { setEntries([]); }
      setLoadedKey(key);
    }
  }} className="grid gap-4">
    <header className="flex items-center justify-between">
      <Link className="flex items-center gap-2 font-semibold" href={summary ? "/profile" : "/home?view=profile"}><span className="grid size-9 place-items-center rounded-full bg-brand-primary text-white"><UserRound size={18}/></span>Hey, {name}<ChevronRight size={15}/></Link>
      <Link href={summary ? "/notifications" : "/sign-in?next=/notifications"} aria-label="Notifications" className="grid size-11 place-items-center rounded-full text-brand-primary"><Bell size={20}/></Link>
    </header>
    <section className="grid min-w-0 gap-2">
      <div className="flex justify-between"><h1 className="font-semibold">Continue studying</h1><Link className="text-sm text-brand-primary" href={summary ? "/study" : "/courses"}>See all ›</Link></div>
      {courses.length > 0 && <div className="flex gap-2 overflow-x-auto pb-1">{courses.map(c => <button type="button" key={c.offering_id} aria-pressed={course?.offering_id === c.offering_id} onClick={() => select(c.offering_id)} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs aria-pressed:border-brand-primary aria-pressed:text-brand-primary">{c.code}</button>)}</div>}
      <div className="grid gap-3 rounded-card border border-line bg-surface-tint p-4">
        <div className="flex items-center gap-3"><BookOpen className="shrink-0 text-brand-primary"/><div className="min-w-0 flex-1"><strong>{lesson?.title || course?.title || (summary ? "Choose your courses" : "Explore course samples")}</strong>
        {course && <><p className="text-xs text-ink-muted">{course.lessons_completed} of {course.lessons_total} lessons completed</p><progress aria-label="Course progress" className="w-full accent-brand-primary" value={course.lessons_completed} max={course.lessons_total || 1}/></>}</div></div>
        <Link className="w-fit rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-white" href={href}>{lesson ? "Continue" : course ? "Open course" : "Browse courses"}</Link>
      </div>
    </section>
    <section className="rounded-card border border-line bg-white p-4">
      <h2 className="font-semibold">Plan your day</h2><p suppressHydrationWarning className="text-xs text-ink-muted">{new Date().toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}</p>
      {todays.length ? <ul className="my-4 grid gap-2">{todays.map((e,i)=><li key={i}><small>{e.kind}</small> · {e.title}</li>)}</ul> : <div className="grid justify-items-center gap-2 py-5 text-center"><CalendarDays className="text-brand-primary" size={32}/><strong className="text-sm">Nothing planned yet</strong></div>}
      <div className="flex flex-wrap justify-center gap-2">{(["Timetable","Task","Countdown"] as const).map(k=><button key={k} type="button" onClick={()=>choose(k)} className="inline-flex items-center gap-1 rounded-full border border-brand-primary px-3 py-2 text-xs text-brand-primary"><Plus size={13}/>{k}</button>)}</div>
      {kind && <form key={kind} className="mt-4 grid gap-2" onSubmit={event=>{
        event.preventDefault(); const data = new FormData(event.currentTarget); const title = String(data.get("title")).trim(); if (!title) return;
        const next = [...entries,{title,date:String(data.get("date")),kind}];
        try { localStorage.setItem(key,JSON.stringify(next)); setEntries(next); setError(""); choose(null); } catch { setError("Could not save on this device."); }
      }}><label>{kind} title<input required name="title" className="block w-full rounded-control border p-2"/></label><label>Date<input required name="date" type="date" defaultValue={today} className="block rounded-control border p-2"/></label><div className="flex gap-4"><button className="font-semibold text-brand-primary">Save</button><button type="button" onClick={()=>choose(null)}>Cancel</button></div>{error && <p role="alert">{error}</p>}</form>}
      {entries.some(e=>e.date!==today) && <details className="mt-3 text-sm"><summary>Other dates</summary>{entries.filter(e=>e.date!==today).map((e,i)=><p key={i}>{e.date} · {e.kind} · {e.title}</p>)}</details>}
    </section>
  </section>;
}
