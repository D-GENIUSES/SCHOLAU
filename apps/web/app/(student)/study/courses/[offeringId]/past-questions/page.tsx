"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, FileQuestion } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCourseOverview } from "@scholau/api/react";
import styles from "./past-questions.module.css";
import papers from "@/data/past-papers.json";

type Material = { id: string; filename: string; bytes: number };
type PastPaper = (typeof papers)[number];
type PaperRow = { key: string; title: string; year?: number; href: string };
const paperLabel = /past[\s_-]*questions?|question[\s_-]*(?:paper|bank|set)|exam(?:ination)?|practice|mcq|multiple[\s_-]*choice|objective/i;
const titleCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function materialTitle(filename: string) {
  return filename.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim() || filename;
}

function normalizeName(filename: string) {
  return materialTitle(filename).toLocaleLowerCase().replace(/\(\d+\)/g, "").replace(/[^a-z0-9]/g, "");
}

function paperYear(value: string): number | undefined {
  const match = value.match(/\b((?:19|20)\d{2})(?:\s*[/–-]\s*(?:(?:19|20)?\d{2}))?\b/);
  return match ? Number(match[1]) : undefined;
}

function roman(value: number) {
  const digits: Array<[number, string]> = [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
  let remaining = value;
  let label = "";
  for (const [amount, numeral] of digits) while (remaining >= amount) { label += numeral; remaining -= amount; }
  return label;
}

export default function PastQuestionsPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const overview = useCourseOverview(offeringId);
  return <PastQuestionsList key={offeringId} offeringId={offeringId} courseCode={overview.data?.course.code} />;
}

function PastQuestionsList({ offeringId, courseCode }: { offeringId: string; courseCode?: string }) {
  const [items, setItems] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const coursePapers = useMemo(() => papers.filter(paper => paper.courseCode.toLowerCase() === courseCode?.toLowerCase()), [courseCode]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/course-materials?offeringId=${encodeURIComponent(offeringId)}`, {
      credentials: "same-origin", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error("Past questions could not be loaded.");
      const body = await response.json();
      const published: Material[] = (Array.isArray(body.items) ? body.items : []).filter((item: Material) => paperLabel.test(item.filename));
      published.sort((a, b) => titleCollator.compare(materialTitle(a.filename), materialTitle(b.filename)));
      if (!controller.signal.aborted) setItems(published);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Published question files could not be loaded.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [offeringId, retry]);

  const staticSources = new Set(coursePapers.map(paper => normalizeName(paper.sourceReference.split("/").at(-1) ?? paper.source)));
  const publishedRows = items.filter(item => !staticSources.has(normalizeName(item.filename)));
  const years = new Map<number, PaperRow[]>();
  const undatedPast: PaperRow[] = [];
  const undatedPractice: PaperRow[] = [];
  const paperExams: PastPaper[] = [];
  const practiceSets: PastPaper[] = [];
  for (const paper of coursePapers) {
    if (paper.kind === "past") paperExams.push(paper);
    else practiceSets.push(paper);
  }
  for (const item of publishedRows) {
    const title = materialTitle(item.filename);
    const year = paperYear(title);
    const isPast = /past[\s_-]*questions?|question[\s_-]*paper|exam(?:ination)?/i.test(title);
    const row: PaperRow = { key: item.id, title, ...(year ? { year } : {}), href: `/api/course-materials?offeringId=${encodeURIComponent(offeringId)}&material=${encodeURIComponent(item.id)}` };
    if (year) years.set(year, [...(years.get(year) ?? []), row]);
    else if (isPast) undatedPast.push(row);
    else undatedPractice.push(row);
  }
  for (const paper of paperExams) {
    const year = paperYear(paper.year || paper.title);
    if (year) years.set(year, [...(years.get(year) ?? []), { key: paper.id, title: paper.title, year, href: `/study/courses/${offeringId}/past-questions/${paper.id}` }]);
  }
  const yearGroups = [...years.entries()].sort((a, b) => b[0] - a[0]).map(([year, rows]) => ({ year, rows: rows.sort((a, b) => titleCollator.compare(a.title, b.title)) }));
  for (const paper of practiceSets) undatedPractice.push({ key: paper.id, title: paper.title, href: `/study/courses/${offeringId}/past-questions/${paper.id}` });
  undatedPast.sort((a, b) => titleCollator.compare(a.title, b.title));
  undatedPractice.sort((a, b) => titleCollator.compare(a.title, b.title));
  const hasContent = yearGroups.length > 0 || undatedPast.length > 0 || undatedPractice.length > 0;

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.back} href={`/study/courses/${offeringId}`} aria-label="Back to course"><ArrowLeft size={22} aria-hidden="true" /></Link>
      <h1>{courseCode ? `${courseCode} Past Questions` : "Past Questions"}</h1>
    </header>
    {loading ? <p className={styles.message} role="status">Loading past questions…</p> : null}
    {error ? <div className={styles.message} role="status"><p>{error}</p><button type="button" onClick={() => { setLoading(true); setError(""); setRetry(value => value + 1); }}>Try again</button></div> : null}
    {!loading && hasContent ? <div className={styles.groups}>
      {yearGroups.map(group => <section className={styles.paperSection} key={group.year} aria-labelledby={`year-${group.year}`}>
        <h2 id={`year-${group.year}`}>{group.year}</h2><ul className={styles.list}>{group.rows.map(row => <PaperRow key={row.key} row={row} />)}</ul>
      </section>)}
      {undatedPast.length ? <NumberedRows title="Past Questions" rows={undatedPast} courseCode={courseCode} /> : null}
      {undatedPractice.length ? <NumberedRows title="Practice" rows={undatedPractice} courseCode={courseCode} /> : null}
    </div> : null}
    {!loading && !hasContent ? <div className={styles.empty}><FileQuestion size={27} aria-hidden="true" /><strong>No past questions published yet</strong><p>Past papers and practice sets will appear here when they are available for this course.</p></div> : null}
  </main>;
}

function NumberedRows({ title, rows, courseCode }: { title: "Past Questions" | "Practice"; rows: PaperRow[]; courseCode?: string }) {
  return <section className={styles.paperSection} aria-labelledby={`group-${title.replaceAll(" ", "-")}`}><h2 id={`group-${title.replaceAll(" ", "-")}`}>{title}</h2><ul className={styles.list}>{rows.map((row, index) => <PaperRow key={row.key} row={row} label={`${title === "Practice" ? "Practice" : "Past Questions"} ${roman(index + 1)}${courseCode ? ` ${courseCode}` : ""}`} />)}</ul></section>;
}

function PaperRow({ row, label }: { row: PaperRow; label?: string }) {
  return <li><Link className={styles.card} href={row.href}>
    <span className={styles.icon}><FileQuestion size={20} strokeWidth={1.6} aria-hidden="true" /></span>
    <span className={styles.title}>{label ?? (row.year ? `${row.year} · ${row.title}` : row.title)}</span>
    <ChevronRight className={styles.chevron} size={24} strokeWidth={1.7} aria-hidden="true" />
  </Link></li>;
}
