"use client";

import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { useEffect, useState } from "react";

type Material = { id: string; filename: string; bytes: number };
const paperLabel = /past[\s_-]*questions?|question[\s_-]*paper|exam|examination|practice|\b(19|20)\d{2}\b/i;

export default function PastQuestionsPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const [offeringId, setOfferingId] = useState("");
  const [items, setItems] = useState<Material[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; void params.then(({ offeringId: id }) => { setOfferingId(id); return fetch(`/api/course-materials?offeringId=${encodeURIComponent(id)}`, { credentials: "same-origin" }); }).then(async response => { if (!response) return; if (!response.ok) throw new Error("Past questions could not be loaded."); const body = await response.json(); const papers = (Array.isArray(body.items) ? body.items : []).filter((item: Material) => paperLabel.test(item.filename)); if (active) setItems(papers); }).catch(() => { if (active) setError("Past questions could not be loaded. Please try again."); }); return () => { active = false; }; }, [params]);
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>Study</p><h1>Past Questions</h1><span>Past papers and practice materials for this course</span></header>{error ? <p role="status">{error}</p> : items.length ? <ul className="course-resource-list">{items.map(item => <li key={item.id}><FileQuestion size={20}/><span><strong>{item.filename}</strong><small>Practice material · {Math.max(1, Math.round(item.bytes / 1024))} KB</small></span><a href={`/api/course-materials?offeringId=${encodeURIComponent(offeringId)}&material=${encodeURIComponent(item.id)}`} aria-label={`Open ${item.filename}`}>Open</a></li>)}</ul> : <div className="course-subpage-empty"><FileQuestion size={28}/><strong>No past questions published yet</strong><p>Past papers and course practice sets will appear here when they are available.</p></div>}</main>;
}
