"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, Download, FileQuestion, FileText, ListChecks } from "lucide-react";
import { useEffect, useState } from "react";

type Material = { id: string; filename: string; bytes: number };
type Category = "Course outline" | "Past questions" | "Practice & assignments" | "Lecture material";
const categoryOrder: Category[] = ["Course outline", "Past questions", "Practice & assignments", "Lecture material"];

function category(filename: string): Category {
  if (/outline|syllabus|course.?plan/i.test(filename)) return "Course outline";
  if (/past[\s_-]*questions?|question[\s_-]*paper|exams?|examination/i.test(filename)) return "Past questions";
  if (/practice|quiz|mcq|assignment|tutorial|sample.?question/i.test(filename)) return "Practice & assignments";
  return "Lecture material";
}

function cleanName(filename: string) {
  return filename.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim() || filename;
}

export default function CourseMaterialsPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const [offeringId, setOfferingId] = useState("");
  const [items, setItems] = useState<Material[]>([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void params.then(({ offeringId: id }) => {
      setOfferingId(id);
      return fetch(`/api/course-materials?offeringId=${encodeURIComponent(id)}`, { credentials: "same-origin", signal: controller.signal });
    }).then(async response => {
      if (!response) return;
      if (!response.ok) throw new Error("Course materials could not be loaded.");
      const body = await response.json();
      if (!controller.signal.aborted) setItems(Array.isArray(body.items) ? body.items : []);
    }).catch(() => { if (!controller.signal.aborted) setError("Course materials could not be loaded. Please try again."); });
    return () => controller.abort();
  }, [params, retry]);
  const groups = categoryOrder.map(label => ({ label, items: items.filter(item => category(item.filename) === label) })).filter(group => group.items.length);
  return <main className="course-subpage course-materials-page">
    <Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link>
    <header><p>Study</p><h1>Course Material</h1><span>{items.length ? `${items.length} published ${items.length === 1 ? "item" : "items"}` : "Files grouped by topic and type"}</span></header>
    {error ? <p className="course-materials-error" role="status">{error} <button type="button" onClick={() => { setError(""); setRetry(value => value + 1); }}>Try again</button></p> : null}
    {groups.length ? <div className="course-material-groups">{groups.map(group => {
      const Icon = group.label === "Past questions" ? FileQuestion : group.label === "Course outline" ? ListChecks : group.label === "Practice & assignments" ? FileText : BookOpen;
      return <section key={group.label} aria-labelledby={`material-${group.label}`}><h2 id={`material-${group.label}`}><span>{group.label}</span><small>{group.items.length}</small></h2><ul className="course-resource-list">{group.items.map(item => <li key={item.id}><Icon size={19} aria-hidden/><span><strong>{cleanName(item.filename)}</strong><small>{Math.max(1, Math.round(item.bytes / 1024))} KB</small></span><a href={`/api/course-materials?offeringId=${encodeURIComponent(offeringId)}&material=${encodeURIComponent(item.id)}`} aria-label={`Open ${cleanName(item.filename)}`}><Download size={17}/></a></li>)}</ul></section>;
    })}</div> : !error ? <div className="course-subpage-empty"><BookOpen size={28}/><strong>No course material yet</strong><p>Published notes, outlines and practice papers will appear here.</p></div> : null}
  </main>;
}
