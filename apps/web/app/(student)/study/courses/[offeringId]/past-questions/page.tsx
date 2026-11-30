"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, FileQuestion } from "lucide-react";
import { useMemo } from "react";
import { useCourseOverview } from "@scholau/api/react";
import styles from "./past-questions.module.css";
import papers from "@/data/past-papers.json";

type PastPaper = (typeof papers)[number];
type PaperRow = { key: string; title: string; year?: number; href: string };
const titleCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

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
  const courseCode = overview.data?.course.code;
  const coursePapers = useMemo(() => papers.filter(paper => paper.courseCode.toLowerCase() === courseCode?.toLowerCase()), [courseCode]);
  const years = new Map<number, PaperRow[]>();
  const undatedPast: PaperRow[] = [];
  const practiceSets: PastPaper[] = [];
  for (const paper of coursePapers) {
    const year = paperYear(paper.year || paper.title);
    const row = { key: paper.id, title: paper.title, ...(year ? { year } : {}), href: `/study/courses/${offeringId}/past-questions/${paper.id}` };
    if (paper.kind === "past" && year) years.set(year, [...(years.get(year) ?? []), row]);
    else if (paper.kind === "past") undatedPast.push(row);
    else practiceSets.push(paper);
  }
  const yearGroups = [...years.entries()].sort((a, b) => b[0] - a[0]).map(([year, rows]) => ({ year, rows: rows.sort((a, b) => titleCollator.compare(a.title, b.title)) }));
  undatedPast.sort((a, b) => titleCollator.compare(a.title, b.title));
  practiceSets.sort((a, b) => titleCollator.compare(a.title, b.title));
  const hasContent = yearGroups.length > 0 || undatedPast.length > 0 || practiceSets.length > 0;

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.back} href={`/study/courses/${offeringId}`} aria-label="Back to course"><ArrowLeft size={22} aria-hidden="true" /></Link>
      <h1>{courseCode ? `${courseCode} Past Questions` : "Past Questions"}</h1>
    </header>
    {overview.isPending ? <p className={styles.message} role="status">Loading past questions…</p> : null}
    {overview.isError ? <div className={styles.message} role="status"><p>Past questions could not be loaded.</p><button type="button" onClick={() => void overview.refetch()}>Try again</button></div> : null}
    {!overview.isPending && !overview.isError && hasContent ? <div className={styles.groups}>
      {yearGroups.map(group => <section className={styles.paperSection} key={group.year} aria-labelledby={`year-${group.year}`}>
        <h2 id={`year-${group.year}`}>{group.year}</h2><ul className={styles.list}>{group.rows.map(row => <PaperRow key={row.key} row={row} />)}</ul>
      </section>)}
      {undatedPast.length ? <NumberedRows title="Past Questions" rows={undatedPast} courseCode={courseCode} offeringId={offeringId} /> : null}
      {practiceSets.length ? <NumberedRows title="Practice" rows={practiceSets.map(paper => ({ key: paper.id, title: paper.title, href: `/study/courses/${offeringId}/past-questions/${paper.id}` }))} courseCode={courseCode} offeringId={offeringId} /> : null}
    </div> : null}
    {!overview.isPending && !overview.isError && !hasContent ? <div className={styles.empty}><FileQuestion size={27} aria-hidden="true" /><strong>No past questions published yet</strong><p>Question sets will appear here when they are available for this course.</p></div> : null}
  </main>;
}

function NumberedRows({ title, rows, courseCode, offeringId }: { title: "Past Questions" | "Practice"; rows: PaperRow[]; courseCode?: string; offeringId: string }) {
  return <section className={styles.paperSection} aria-labelledby={`group-${title.replaceAll(" ", "-")}`}><h2 id={`group-${title.replaceAll(" ", "-")}`}>{title}</h2><ul className={styles.list}>{rows.map((row, index) => <PaperRow key={row.key} row={{ ...row, href: `/study/courses/${offeringId}/past-questions/${row.key}` }} label={`${title === "Practice" ? "Practice" : "Past Questions"} ${roman(index + 1)}${courseCode ? ` ${courseCode}` : ""}`} />)}</ul></section>;
}

function PaperRow({ row, label }: { row: PaperRow; label?: string }) {
  return <li><Link className={styles.card} href={row.href}>
    <span className={styles.icon}><FileQuestion size={20} strokeWidth={1.6} aria-hidden="true" /></span>
    <span className={styles.title}>{label ?? row.title}</span>
    <ChevronRight className={styles.chevron} size={24} strokeWidth={1.7} aria-hidden="true" />
  </Link></li>;
}
