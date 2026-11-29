"use client";

import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { useEffect, useState } from "react";

export default function CourseNotesPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const [offeringId, setOfferingId] = useState("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => { let active = true; void params.then(({ offeringId: id }) => { if (!active) return; setOfferingId(id); setNote(localStorage.getItem(`scholau:course-notes:${id}`) ?? ""); }); return () => { active = false; }; }, [params]);
  function save() { try { localStorage.setItem(`scholau:course-notes:${offeringId}`, note); setSaved(true); window.setTimeout(() => setSaved(false), 1800); } catch { setSaved(false); } }
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>Study</p><h1>Note Taker</h1><span>Your private notes for this course</span></header><label className="course-note-editor">Notes<textarea value={note} onChange={event => setNote(event.target.value)} placeholder="Write and organize your course notes…" rows={12}/></label><button type="button" className="course-note-save" onClick={save}><Save size={17}/>{saved ? "Saved" : "Save notes"}</button><p className="course-note-footnote">Notes are saved on this device.</p></main>;
}
