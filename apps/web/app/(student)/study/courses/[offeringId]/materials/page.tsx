"use client";

import Link from "next/link";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { useEffect, useState } from "react";

type Material = { id: string; filename: string; bytes: number };

export default function CourseMaterialsPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const [offeringId, setOfferingId] = useState("");
  const [items, setItems] = useState<Material[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; void params.then(({ offeringId: id }) => { setOfferingId(id); return fetch(`/api/course-materials?offeringId=${encodeURIComponent(id)}`, { credentials: "same-origin" }); }).then(async response => { if (!response) return; if (!response.ok) throw new Error("Course materials could not be loaded."); const body = await response.json(); if (active) setItems(Array.isArray(body.items) ? body.items : []); }).catch(() => { if (active) setError("Course materials could not be loaded. Please try again."); }); return () => { active = false; }; }, [params]);
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>Study</p><h1>Course Material</h1><span>Published files for this course</span></header>{error ? <p role="status">{error}</p> : items.length ? <ul className="course-resource-list">{items.map(item => <li key={item.id}><FileText size={20}/><span><strong>{item.filename}</strong><small>{Math.max(1, Math.round(item.bytes / 1024))} KB</small></span><a href={`/api/course-materials?offeringId=${encodeURIComponent(offeringId)}&material=${encodeURIComponent(item.id)}`} aria-label={`Download ${item.filename}`}><Download size={18}/></a></li>)}</ul> : <div className="course-subpage-empty"><FileText size={28}/><strong>No course material yet</strong><p>Published notes and documents will appear here.</p></div>}</main>;
}
