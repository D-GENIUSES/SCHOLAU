"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, FileQuestion } from "lucide-react";
import { useMemo } from "react";
import { useCourseOverview, usePastPapers } from "@scholau/api/react";
import { pastPaperCourseKey, pastPaperSession } from "@scholau/core";
import styles from "./past-questions.module.css";


type PastPaper = Omit<import("@scholau/core").PastPaper, "questions"> & { questionCount: number };
type PaperRow = { key: string; title: string; href: string };
const titleCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export default function PastQuestionsPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const overview = useCourseOverview(offeringId);
  const courseCode = overview.data?.course.code;
  const library = usePastPapers(overview.data?.offering_id ?? "");
  const coursePapers = useMemo(() => (library.data ?? []).filter(paper => pastPaperCourseKey(paper.courseCode) === pastPaperCourseKey(courseCode ?? "")), [courseCode, library.data]);
  const years = new Map<string, { start: number; rows: PaperRow[] }>();
  const undatedPast: PaperRow[] = [];
  const practiceSets: PastPaper[] = [];
  for (const paper of coursePapers) {
    const year = pastPaperSession(paper.year || paper.title);
    const row = { key: paper.id, title: paper.title, href: `/study/courses/${offeringId}/past-questions/${paper.id}` };
    if (paper.kind === "past" && year) years.set(year.label, { start: year.start, rows: [...(years.get(year.label)?.rows ?? []), row] });
    else if (paper.kind === "past") undatedPast.push(row);
    else practiceSets.push(paper);
  }
  const yearGroups = [...years.entries()].sort((a, b) => b[1].start - a[1].start || titleCollator.compare(b[0], a[0])).map(([year, group]) => ({ year, rows: group.rows.sort((a, b) => titleCollator.compare(a.title, b.title)) }));
  undatedPast.sort((a, b) => titleCollator.compare(a.title, b.title));
  practiceSets.sort((a, b) => titleCollator.compare(a.title, b.title));
  const hasContent = yearGroups.length > 0 || undatedPast.length > 0 || practiceSets.length > 0;

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.back} href={`/study/courses/${offeringId}`} aria-label="Back to course"><ArrowLeft size={22} aria-hidden="true" /></Link>
      <h1>{courseCode ? `${courseCode} Past Questions` : "Past Questions"}</h1>
    </header>
    {(overview.isPending || library.isPending) ? <p className={styles.message} role="status">Loading past questions…</p> : null}
    {(overview.isError || library.isError) ? <div className={styles.message} role="status"><p>Past questions could not be loaded.</p><button type="button" onClick={() => { void overview.refetch(); void library.refetch(); }}>Try again</button></div> : null}
    {!overview.isPending && !overview.isError && !library.isPending && !library.isError && hasContent ? <div className={styles.groups}>
      {yearGroups.map(group => <section className={styles.paperSection} key={group.year} aria-labelledby={`year-${group.year}`}>
        <h2 id={`year-${group.year}`}>{group.year}</h2><ul className={styles.list}>{group.rows.map(row => <PaperRow key={row.key} row={row} />)}</ul>
      </section>)}
      {undatedPast.length ? <PaperSection title="Past Questions" rows={undatedPast} offeringId={offeringId} /> : null}
      {practiceSets.length ? <PaperSection title="Practice" rows={practiceSets.map(paper => ({ key: paper.id, title: paper.title, href: `/study/courses/${offeringId}/past-questions/${paper.id}` }))} offeringId={offeringId} /> : null}
    </div> : null}
    {!overview.isPending && !overview.isError && !library.isPending && !library.isError && !hasContent ? <div className={styles.empty}><FileQuestion size={27} aria-hidden="true" /><strong>No past questions published yet</strong><p>Question sets will appear here when they are available for this course.</p></div> : null}
  </main>;
}

function PaperSection({ title, rows, offeringId }: { title: "Past Questions" | "Practice"; rows: PaperRow[]; offeringId: string }) {
  return <section className={styles.paperSection} aria-labelledby={`group-${title.replaceAll(" ", "-")}`}><h2 id={`group-${title.replaceAll(" ", "-")}`}>{title}</h2><ul className={styles.list}>{rows.map(row => <PaperRow key={row.key} row={{ ...row, href: `/study/courses/${offeringId}/past-questions/${row.key}` }} />)}</ul></section>;
}

function PaperRow({ row }: { row: PaperRow }) {
  return <li><Link className={styles.card} href={row.href}>
    <span className={styles.icon}><FileQuestion size={20} strokeWidth={1.6} aria-hidden="true" /></span>
    <span className={styles.title}>{row.title}</span>
    <ChevronRight className={styles.chevron} size={24} strokeWidth={1.7} aria-hidden="true" />
  </Link></li>;
}
