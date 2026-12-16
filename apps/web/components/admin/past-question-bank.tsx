"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useScholauApi } from "@scholau/api/react";
import { bankPaperSchema, paperPublicationIssues, type BankData, type BankRow, type BankMutation, type PastPaper, type PaperQuestion } from "@scholau/core";
import { BookOpen, ChevronRight, FileUp, FolderOpen, Plus, Search, Trash2 } from "lucide-react";
import s from "./past-question-bank.module.css";

const status = (p: BankRow) => p.deleted_at ? "Trash" : p.published_revision === p.revision ? "Published" : p.published_revision ? "Unpublished changes" : "Draft";
const yearLabel = (p: PastPaper) => p.kind === "practice" ? "Practice" : p.year || "Year unknown";
const emptyPaper = (id: string): PastPaper => ({ id, title: "Untitled exam", courseCode: "", courseLabel: "", kind: "past", year: "", source: "", sourceReference: "", answerKeyAvailable: false, durationMinutes: null, questions: [], classificationConfirmed: false });

export function PastQuestionBank() {
  const api = useScholauApi();
  const qc = useQueryClient();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const data = useQuery({ queryKey: ["admin-past-bank"], queryFn: api.getPastPaperBank, refetchInterval: q => q.state.data?.imports.some(j => ["queued", "processing"].includes(j.status)) ? 5000 : false });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fresh, setFresh] = useState<BankRow | null>(null);
  const file = useRef<HTMLInputElement>(null);
  function navigate(values: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(values)) { if (value) next.set(key, value); else next.delete(key); }
    router.push(`${path}?${next}`);
  }
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-past-bank"] });
  if (data.isPending) return <div className={s.bank} role="status">Loading question bank…</div>;
  if (data.isError) return <div className={s.bank}><p role="alert">The question bank could not be loaded. {data.error.message}</p><button onClick={() => void data.refetch()}>Try again</button></div>;
  const bank = data.data;
  const university = params.get("university") || bank.universities[0]?.id || "";
  const faculty = params.get("faculty") || "";
  const department = params.get("department") || "";
  const course = params.get("course") || "";
  const year = params.get("year") || "";
  const search = params.get("search") || "";
  const state = params.get("state") || "";
  const level = params.get("level") || "";
  const semester = params.get("semester") || "";
  const selected = fresh ?? bank.papers.find(p => p.id === params.get("paper"));
  const eligible = bank.offerings.filter(o => o.university_id === university && (!faculty || bank.departments.some(d => d.id === o.department_id && d.faculty_id === faculty)) && (!department || o.department_id === department) && (!level || o.level_id === level) && (!semester || o.semester_id === semester));
  const inScope = (p: BankRow, offerings = eligible) => !p.course_id || offerings.some(o => o.course_id === p.course_id && (!p.department_ids.length || p.department_ids.includes(o.department_id)));
  const rows = bank.papers.filter(p => p.university_id === university && (state === "Trash" ? !!p.deleted_at : !p.deleted_at) && inScope(p) && (!course || p.course_id === course) && (!year || yearLabel(p.draft) === year) && (!state || status(p) === state) && (!search || `${p.draft.title} ${p.draft.courseCode} ${p.draft.questions.map(q => q.prompt).join(" ")}`.toLowerCase().includes(search.toLowerCase())));
  const flat = !!search || !!state;
  const groups = flat ? [] : !faculty ? bank.faculties.filter(f => f.university_id === university).map(f => ({ id: f.id, label: f.name, key: "faculty", offerings: eligible.filter(o => bank.departments.some(d => d.id === o.department_id && d.faculty_id === f.id)) }))
    : !department ? bank.departments.filter(d => d.faculty_id === faculty).map(d => ({ id: d.id, label: d.name, key: "department", offerings: eligible.filter(o => o.department_id === d.id) }))
    : !course ? bank.courses.filter(c => eligible.some(o => o.course_id === c.id)).map(c => ({ id: c.id, label: `${c.code} · ${c.title}`, key: "course", offerings: eligible.filter(o => o.course_id === c.id) }))
    : !year ? [...new Set(rows.map(p => yearLabel(p.draft)))].sort((a, b) => b.localeCompare(a, "en", { numeric: true })).map(y => ({ id: y, label: y, key: "year", offerings: eligible })) : [];
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true); setError(""); setNotice("");
    try {
      for (const f of Array.from(files)) {
        if (!f.size || f.size > 50 * 1024 * 1024) throw new Error("Choose a file between 1 byte and 50 MB.");
        if (f.size > 4 * 1024 * 1024) {
          const mime = ({ pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" } as Record<string, string>)[f.name.split(".").pop()?.toLowerCase() ?? ""];
          if (!mime) throw new Error("Unsupported file type.");
          const hash = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
          const sha256 = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
          const input = { universityId: university, courseId: course || null, departmentIds: course && department ? [department] : [], filename: f.name, mime, bytes: f.size, sha256 };
          const prepare = await fetch("/api/past-paper-import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, action: "prepare" }) });
          const signed = await prepare.json(); if (!prepare.ok) throw new Error(signed.error);
          const uploaded = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": mime, "x-amz-meta-sha256": sha256 }, body: f });
          if (!uploaded.ok) throw new Error("Direct upload failed. Check the storage upload configuration.");
          const complete = await fetch("/api/past-paper-import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, action: "complete" }) });
          const completed = await complete.json(); if (!complete.ok) throw new Error(completed.error);
          continue;
        }
        const body = new FormData(); body.set("file", f); body.set("universityId", university); body.set("courseId", course);
        body.set("departmentIds", JSON.stringify(course && department ? [department] : []));
        const res = await fetch("/api/past-paper-import", { method: "POST", body });
        const result = await res.json(); if (!res.ok) throw new Error(result.error);
      }
      setNotice("Files received. Extraction continues in the background. Previously uploaded files reuse their existing import."); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(false); if (file.current) file.current.value = ""; }
  }
  function create() {
    const id = crypto.randomUUID();
    setFresh({ id, university_id: university, course_id: course || null, department_ids: course && department ? [department] : [], revision: 0, published_revision: null, deleted_at: null, updated_at: new Date().toISOString(), import_id: null, draft: { ...emptyPaper(id), ...(year && !["Practice", "Year unknown"].includes(year) ? { year } : {}), kind: year === "Practice" ? "practice" : "past" } });
  }
  if (selected) return <PaperEditor key={selected.id} row={selected} bank={bank} onClose={() => { setFresh(null); navigate({ paper: "" }); }} onSaved={async row => { setFresh(null); qc.setQueryData<BankData>(["admin-past-bank"], old => old ? { ...old, papers: [...old.papers.filter(p => p.id !== row.id), row] } : old); navigate({ paper: row.id }); await refresh(); }} />;
  return <div className={s.bank}>
    <header className={s.header}><div><h1>Past Questions Bank</h1><p className={s.muted}>Organise, review and publish your examination library.</p></div><div className={s.actions}><button onClick={create}><Plus size={16} className="inline" /> Create exam</button><button className={s.primary} onClick={() => file.current?.click()} disabled={uploading || !university}><FileUp size={16} className="inline" /> {uploading ? "Uploading…" : "Import files"}</button><input ref={file} hidden type="file" multiple accept=".pdf,.docx,.jpg,.jpeg,.png" onChange={e => void upload(e.target.files)} /></div></header>
    <div className={s.toolbar}>
      <label>University<select value={university} onChange={e => navigate({ university: e.target.value, faculty: "", department: "", course: "", year: "" })}>{bank.universities.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
      <label><span><Search size={14} className="inline" /> Search exams and questions</span><input value={search} placeholder="Course, title or question text" onChange={e => navigate({ search: e.target.value })} /></label>
      <label>Status<select value={state} onChange={e => navigate({ state: e.target.value })}><option value="">All active</option>{["Draft", "Published", "Unpublished changes", "Trash"].map(t => <option key={t}>{t}</option>)}</select></label>
      <label>Level<select value={level} onChange={e => navigate({ level: e.target.value })}><option value="">All levels</option>{bank.levels.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      <label>Semester<select value={semester} onChange={e => navigate({ semester: e.target.value })}><option value="">All semesters</option>{bank.semesters.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    </div>
    <nav className={s.crumbs} aria-label="Bank location"><button onClick={() => navigate({ faculty: "", department: "", course: "", year: "" })}>Faculties</button>{faculty && <><ChevronRight size={14}/><button onClick={() => navigate({ department: "", course: "", year: "" })}>{bank.faculties.find(f => f.id === faculty)?.name}</button></>}{department && <><ChevronRight size={14}/><button onClick={() => navigate({ course: "", year: "" })}>{bank.departments.find(d => d.id === department)?.name}</button></>}{course && <><ChevronRight size={14}/><button onClick={() => navigate({ year: "" })}>{bank.courses.find(c => c.id === course)?.code}</button></>}{year && <><ChevronRight size={14}/><span>{year}</span></>}</nav>
    {error && <p className={s.error} role="alert">{error}</p>}{notice && <p className={s.success} role="status">{notice}</p>}
    <p className={s.muted}>{rows.length} exams · {rows.reduce((n, p) => n + p.draft.questions.length, 0)} questions in this view</p>
    {!!groups.length && <div className={s.grid}>{groups.map(g => { const contents = rows.filter(p => p.course_id && inScope(p, g.offerings) && (g.key !== "year" || yearLabel(p.draft) === g.id)); return <button className={s.tile} key={g.id} onClick={() => navigate({ [g.key]: g.id })}><FolderOpen size={23}/><strong>{g.label}</strong><span className={s.muted}>{contents.length} exams · {contents.reduce((n, p) => n + p.draft.questions.length, 0)} questions</span></button>; })}</div>}
    {(flat || !!year || !groups.length) && <section className={s.panel} aria-label="Exams">{rows.length ? rows.map(p => <div className={s.row} key={p.id}><div><strong>{p.draft.title}</strong><p className={s.muted}>{p.draft.courseCode || "Classification required"} · {yearLabel(p.draft)} · {p.draft.questions.length} {p.draft.responseUnit === "part" ? "parts" : "questions"}</p></div><div className={s.actions}><span className={s.badge}>{status(p)}</span><button onClick={() => navigate({ paper: p.id })}>Open exam <ChevronRight size={14} className="inline"/></button></div></div>) : <div className={s.empty}><BookOpen className="mx-auto mb-3"/><p>No exams here yet. Import a file or create an exam.</p></div>}</section>}
    {!flat && !course && rows.some(p => !p.course_id) && <section className={s.panel}><h2>Needs classification</h2>{rows.filter(p => !p.course_id).map(p => <button key={p.id} onClick={() => navigate({ paper: p.id })}>{p.draft.title}</button>)}</section>}
    <section className={s.panel}><div><h2 className="font-semibold">Recent imports</h2><p className={s.muted}>PDF, DOCX, JPG and PNG · up to 50 MB each · review required before publication</p></div>{!bank.imports.length && <p className={s.muted}>Imported documents and their progress will appear here.</p>}{bank.imports.map(j => <div key={j.id} className={s.row}><div><strong>{j.filename}</strong><p className={s.muted}>{j.status === "queued" ? "Waiting for extraction" : j.status === "processing" ? "Reading and extracting exams" : j.status === "review" ? "Ready for review" : "Import failed"} · {new Date(j.created_at).toLocaleString()}</p>{j.error && <p className={s.error}>{j.error}</p>}</div><div className={s.actions}>{j.paper_ids.map((id, i) => <button key={id} onClick={() => navigate({ paper: id })}>Review {j.paper_ids.length > 1 ? `exam ${i + 1}` : "exam"}</button>)}{j.status === "failed" && <button onClick={async () => { try { await api.retryPastPaperImport(j.id); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Retry failed"); } }}>Retry extraction</button>}<span className={s.badge}>{j.status}</span></div></div>)}</section>
  </div>;
}

function PaperEditor({ row, bank, onClose, onSaved }: { row: BankRow; bank: BankData; onClose: () => void; onSaved: (row: BankRow) => Promise<void> }) {
  const api = useScholauApi();
  const [record, setRecord] = useState(row);
  const [paper, setPaper] = useState<PastPaper>(structuredClone(row.draft));
  const [course, setCourse] = useState(row.course_id ?? "");
  const [departments, setDepartments] = useState(row.department_ids);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const history = useQuery({ queryKey: ["past-paper-history", record.id, record.revision], queryFn: () => api.getPastPaperHistory(record.id), enabled: showHistory && record.revision > 0 });
  const original = useQuery({ queryKey: ["past-paper-source", row.import_id], enabled: !!row.import_id, queryFn: async () => { const res = await fetch(`/api/past-paper-import?id=${row.import_id}`); const data = await res.json(); if (!res.ok) throw new Error(data.error); return data as { url: string; mime: string; filename: string }; }, staleTime: 240000 });
  const question = paper.questions[index];
  const patch = (value: Partial<PastPaper>) => { setPaper(p => ({ ...p, ...value })); setDirty(true); setMessage(""); };
  const patchQuestion = (value: PaperQuestion) => patch({ questions: paper.questions.map((q, i) => i === index ? value : q) });
  const allowedDepartments = bank.departments.filter(d => bank.offerings.some(o => o.university_id === row.university_id && o.department_id === d.id && o.course_id === course));
  const issues = [...paperPublicationIssues(paper), ...(!course ? ["Choose a course."] : [])];
  async function mutate(action: BankMutation["action"]) {
    if (action === "delete" && !window.confirm("Move this exam to trash? Students will no longer be able to open it.")) return;
    if (action === "withdraw" && !window.confirm("Withdraw this exam from students? Your draft will be retained.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (action === "save" || action === "publish") bankPaperSchema.parse(paper);
      const saved = await api.mutatePastPaper({ action, id: record.id, revision: record.revision, universityId: row.university_id, courseId: course || null, departmentIds: departments, paper });
      setRecord(saved); setPaper(saved.draft); setDirty(false); await onSaved(saved);
      setMessage(action === "publish" ? "Exam published. Students can now open this version." : action === "delete" ? "Exam moved to trash." : action === "restore" ? "Exam restored as a draft." : action === "withdraw" ? "Exam withdrawn." : "Draft saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save changes."); }
    finally { setBusy(false); }
  }
  function addQuestion() { patch({ questions: [...paper.questions, { id: crypto.randomUUID(), type: "mcq", prompt: "New question", options: ["Option A", "Option B"], correct: null }] }); setIndex(paper.questions.length); }
  function reorder(delta: number) {
    const target = index + delta; if (target < 0 || target >= paper.questions.length) return;
    const questions = [...paper.questions]; [questions[index], questions[target]] = [questions[target]!, questions[index]!]; patch({ questions }); setIndex(target);
  }
  return <div className={s.bank}>
    <header className={s.header}><div><button onClick={() => { if (!dirty || window.confirm("Leave without saving your changes?")) onClose(); }}>← Back to bank</button><h1 className="mt-4">{paper.title}</h1><p className={s.muted}>{status(record)} · Revision {record.revision || "new"}{dirty ? " · Unsaved changes" : ""}</p></div><button onClick={() => setShowHistory(v => !v)}>Change history</button></header>
    {error && <p className={s.error} role="alert">{error}</p>}{message && <p className={s.success} role="status">{message}</p>}
    {showHistory && <section className={s.panel}><h2>Change history</h2>{history.isPending ? <p>Loading history…</p> : history.isError ? <p role="alert">Could not load history.</p> : history.data?.map(h => <p key={h.id} className={s.muted}>{new Date(h.created_at).toLocaleString()} · {h.action} · revision {h.revision} · {h.actor_id ?? "Content migration"}</p>)}</section>}
    <fieldset disabled={busy || !!record.deleted_at} className={s.panel}><legend className="font-semibold">Exam details</legend><div className={s.fields}>
      <label className={s.full}>Title<input value={paper.title} onChange={e => patch({ title: e.target.value })}/></label>
      <label>Course<select value={course} onChange={e => { setCourse(e.target.value); setDepartments([]); const c = bank.courses.find(c => c.id === e.target.value); patch({ courseCode: c?.code ?? "", courseLabel: c?.title ?? "", classificationConfirmed: false }); }}><option value="">Choose a course</option>{bank.courses.filter(c => bank.offerings.some(o => o.university_id === row.university_id && o.course_id === c.id)).map(c => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}</select></label>
      <label>Category<select value={paper.kind} onChange={e => patch({ kind: e.target.value as "past" | "practice" })}><option value="past">Past examination</option><option value="practice">Practice set</option></select></label>
      <label>Year / academic session<input placeholder="2025 or 2025/2026" value={paper.year} onChange={e => patch({ year: e.target.value, yearUnknownConfirmed: false })}/></label>
      <label>Semester / examination period<input value={paper.semester ?? ""} onChange={e => patch({ semester: e.target.value })} placeholder="As printed on the exam"/></label>
      <label>Duration in minutes<input type="number" min="1" value={paper.durationMinutes ?? ""} onChange={e => patch({ durationMinutes: e.target.value ? Number(e.target.value) : null })}/></label>
      <label>Source reference<input value={paper.sourceReference} onChange={e => patch({ sourceReference: e.target.value })}/></label>
      <label className={s.full}>Instructions / notes<textarea value={paper.notes ?? ""} onChange={e => patch({ notes: e.target.value })}/></label>
      <div className={s.full}><p className="mb-2 text-sm font-semibold">Department visibility</p><label className={s.check}><input type="checkbox" checked={!departments.length} onChange={e => { if (e.target.checked) { setDepartments([]); patch({ classificationConfirmed: false }); } }}/>All departments offering this course</label><div className="mt-3 flex flex-wrap gap-4">{allowedDepartments.map(d => <label className={s.check} key={d.id}><input type="checkbox" checked={departments.includes(d.id)} onChange={e => { setDepartments(e.target.checked ? [...departments, d.id] : departments.filter(id => id !== d.id)); patch({ classificationConfirmed: false }); }}/>{d.name}</label>)}</div></div>
      {!paper.year && paper.kind === "past" && <label className={s.check}><input type="checkbox" checked={!!paper.yearUnknownConfirmed} onChange={e => patch({ yearUnknownConfirmed: e.target.checked })}/>I checked the source; its year is unknown.</label>}
      <label className={s.check}><input type="checkbox" checked={!!paper.classificationConfirmed} onChange={e => patch({ classificationConfirmed: e.target.checked })}/>I verified the course and department classification.</label>
    </div></fieldset>
    {!!paper.reviewIssues?.length && <section className={s.warning}><h2 className="font-semibold">Import checks to resolve</h2>{paper.reviewIssues.map((issue, i) => <div className={s.row} key={`${i}:${issue}`}><p>{issue}</p><button disabled={!!record.deleted_at} onClick={() => patch({ reviewIssues: paper.reviewIssues?.filter((_, j) => i !== j) })}>Mark resolved</button></div>)}</section>}
    <div className={original.data ? s.review : ""}>
      {original.data && <aside className={s.panel}><a href={original.data.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline">Open original: {original.data.filename}</a>{original.data.mime === "application/pdf" ? <iframe title="Original examination document" className={s.source} src={`${original.data.url}#page=${question?.source?.page ?? 1}`}/> : original.data.mime.startsWith("image/") ? <img src={original.data.url} alt="Original examination document" className="w-full"/> : <p className={s.muted}>Open the Word document to compare it with the extracted questions.</p>}</aside>}
      <fieldset disabled={busy || !!record.deleted_at} className={s.panel}>
        <div className={s.header}><h2 className="font-semibold">{paper.questions.length} {paper.responseUnit === "part" ? "parts" : "questions"}</h2><button onClick={addQuestion}><Plus size={14} className="inline"/> Add question</button></div>
        {original.isError && <p className={s.warning}>Source preview unavailable. <button onClick={() => void original.refetch()}>Retry</button></p>}
        <nav className={s.questionNav} aria-label="Questions">{paper.questions.map((q, i) => <button key={q.id ?? i} className={i === index ? s.primary : ""} onClick={() => setIndex(i)} aria-label={`Question ${i + 1}${q.reviewNote ? ", needs review" : ""}`} aria-current={i === index ? "true" : undefined}>{i + 1}{q.reviewNote ? " !" : ""}</button>)}</nav>
        {question ? <div className={s.question}>
          <div className={s.actions}><strong>Question {index + 1}</strong><button onClick={() => reorder(-1)} disabled={!index}>Move up</button><button onClick={() => reorder(1)} disabled={index === paper.questions.length - 1}>Move down</button><button className={s.danger} onClick={() => { if (window.confirm("Remove this question from the draft?")) { patch({ questions: paper.questions.filter((_, i) => i !== index) }); setIndex(Math.max(0, index - 1)); } }}><Trash2 size={14} className="inline"/> Remove</button></div>
          <label>Question type<select value={question.type ?? "mcq"} onChange={e => { const { options: _o, correct: _c, acceptedAnswers: _a, verified: _v, rubric: _r, ...base } = question as PaperQuestion & { options?: string[]; correct?: number | null; acceptedAnswers?: string[]; verified?: boolean; rubric?: string }; void _o; void _c; void _a; void _v; void _r; patchQuestion(e.target.value === "mcq" ? { ...base, type: "mcq", options: ["Option A", "Option B"], correct: null } : e.target.value === "written" ? { ...base, type: "written" } : { ...base, type: "fill_in_gap", acceptedAnswers: [], verified: false }); }}><option value="mcq">Multiple choice</option><option value="written">Written response</option><option value="fill_in_gap">Fill in the gap</option></select></label>
          <label>Question text<textarea rows={5} value={question.prompt} onChange={e => patchQuestion({ ...question, prompt: e.target.value })}/></label>
          {(question.type === undefined || question.type === "mcq") && <><div>{question.options.map((option, i) => <label key={i} className="mb-3">Option {String.fromCharCode(65 + i)}<div className={s.actions}><input value={option} onChange={e => patchQuestion({ ...question, options: question.options.map((v, j) => j === i ? e.target.value : v) })}/>{question.options.length > 2 && <button onClick={() => patchQuestion({ ...question, options: question.options.filter((_, j) => j !== i), correct: question.correct === i ? null : question.correct !== null && question.correct > i ? question.correct - 1 : question.correct })}>Remove</button>}</div></label>)}<button disabled={question.options.length >= 12} onClick={() => patchQuestion({ ...question, options: [...question.options, `Option ${String.fromCharCode(65 + question.options.length)}`] })}>Add option</button></div><label>Verified correct answer<select value={question.correct ?? ""} onChange={e => patchQuestion({ ...question, correct: e.target.value === "" ? null : Number(e.target.value) })}><option value="">Unknown — do not grade automatically</option>{question.options.map((_, i) => <option key={i} value={i}>Option {String.fromCharCode(65 + i)}</option>)}</select></label></>}
          {question.type === "fill_in_gap" && <><label>Accepted answers (one per line)<textarea value={question.acceptedAnswers?.join("\n") ?? ""} onChange={e => patchQuestion({ ...question, acceptedAnswers: e.target.value.split("\n"), verified: false })}/></label><label className={s.check}><input type="checkbox" checked={!!question.verified} onChange={e => patchQuestion({ ...question, verified: e.target.checked })}/>These answers have been verified.</label></>}
          {question.type === "written" && <label>Marking guidance<textarea value={question.rubric ?? ""} onChange={e => patchQuestion({ ...question, rubric: e.target.value })}/></label>}
          <label>Marks<input type="number" min="0" value={question.marks ?? ""} onChange={e => patchQuestion({ ...question, marks: e.target.value ? Number(e.target.value) : undefined })}/></label>
          <label>Solution / explanation<textarea value={question.solution?.text ?? ""} onChange={e => patchQuestion({ ...question, solution: e.target.value ? { text: e.target.value, provenance: question.solution?.provenance ?? "authored" } : undefined })}/></label>
          {question.solution && <label>Solution source<select value={question.solution.provenance} onChange={e => patchQuestion({ ...question, solution: { ...question.solution!, provenance: e.target.value as "official" | "authored" } })}><option value="authored">Written by an administrator</option><option value="official">Official answer key</option></select></label>}
          {question.source && <p className={s.muted}>Source: {question.source.filename} · page {question.source.page}</p>}
          {question.sourceImage && <a href={question.sourceImage.src} target="_blank" rel="noreferrer"><img src={question.sourceImage.src} alt={question.sourceImage.alt} className="max-h-96 w-full object-contain"/></a>}
          <label>Attach / replace diagram (image, up to 4 MB)<input type="file" accept="image/png,image/jpeg,image/webp" disabled={!record.revision} onChange={async e => {
            const file = e.target.files?.[0]; if (!file) return;
            const target = question.id; setBusy(true); setError("");
            try {
              const body = new FormData(); body.set("file", file); body.set("paperId", record.id);
              const res = await fetch("/api/past-paper-image", { method: "POST", body }); const image = await res.json();
              if (!res.ok) throw new Error(image.error);
              setPaper(p => ({ ...p, questions: p.questions.map(q => q.id === target ? { ...q, sourceImage: image } : q) })); setDirty(true);
            } catch (err) { setError(err instanceof Error ? err.message : "Image upload failed"); } finally { setBusy(false); }
          }}/></label>
          {!record.revision && <p className={s.muted}>Save this exam once before attaching diagrams.</p>}
          {question.sourceImage && <><label>Image description<input value={question.sourceImage.alt} onChange={e => patchQuestion({ ...question, sourceImage: { ...question.sourceImage!, alt: e.target.value } })}/></label><button onClick={() => patchQuestion({ ...question, sourceImage: undefined })}>Remove diagram</button></>}
          <label>Review note (clear after resolving)<textarea value={question.reviewNote ?? ""} onChange={e => patchQuestion({ ...question, reviewNote: e.target.value })}/></label>
        </div> : <p className={s.empty}>Add your first question or import an examination document.</p>}
      </fieldset>
    </div>
    {!!issues.length && !record.deleted_at && <details className={s.warning}><summary>{issues.length} checks before publication</summary><ul className="mt-3 list-disc pl-5">{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></details>}
    <footer className={`${s.actions} ${s.sticky}`}>
      {record.deleted_at ? <button disabled={busy} onClick={() => void mutate("restore")}>Restore as draft</button> : <><button disabled={busy} onClick={() => void mutate("save")}>{busy ? "Saving…" : "Save draft"}</button><button className={s.primary} disabled={busy || !!issues.length} onClick={() => void mutate("publish")}>Publish reviewed exam</button>{record.published_revision && <button disabled={busy} onClick={() => void mutate("withdraw")}>Withdraw</button>}{record.revision > 0 && <button className={s.danger} disabled={busy} onClick={() => void mutate("delete")}>Move to trash</button>}</>}
    </footer>
  </div>;
}
