"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, FileQuestion } from "lucide-react";
import { useEffect, useState } from "react";
import { useCourseOverview } from "@scholau/api/react";
import styles from "./past-questions.module.css";
import papers from "@/data/past-papers.json";

type Material = { id: string; filename: string; bytes: number };
type PastPaper = (typeof papers)[number];
const paperLabel = /past[\s_-]*questions?|question[\s_-]*paper|exam|examination|practice|\b(19|20)\d{2}\b/i;
const titleCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function materialTitle(filename: string) {
  return filename.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim() || filename;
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
  const coursePapers = papers.filter(paper => paper.courseCode.toLowerCase() === courseCode?.toLowerCase());
  const paperGroups = [
    { label: "Past exam papers", items: coursePapers.filter(paper => paper.kind === "past") },
    { label: "Practice sets", items: coursePapers.filter(paper => paper.kind === "practice") },
  ].filter(group => group.items.length);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/course-materials?offeringId=${encodeURIComponent(offeringId)}`, {
      credentials: "same-origin", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error("Past questions could not be loaded.");
      const body = await response.json();
      const papers: Material[] = (Array.isArray(body.items) ? body.items : [])
        .filter((item: Material) => paperLabel.test(item.filename));
      papers.sort((a, b) => titleCollator.compare(materialTitle(a.filename), materialTitle(b.filename)));
      if (!controller.signal.aborted) setItems(papers);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Past questions could not be loaded. Please try again.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [offeringId, retry]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.back} href={`/study/courses/${offeringId}`} aria-label="Back to course">
          <ArrowLeft size={22} aria-hidden="true" />
        </Link>
        <h1>{courseCode ? `${courseCode} Past Questions` : "Past Questions"}</h1>
      </header>
      {loading ? <p className={styles.message} role="status">Loading past questions…</p>
        : error && !coursePapers.length ? <div className={styles.message} role="status"><p>{error}</p><button type="button" onClick={() => { setLoading(true); setError(""); setRetry(value => value + 1); }}>Try again</button></div>
        : items.length || coursePapers.length ? (
          <>
            {error ? <p className={styles.message} role="status">Published course files could not be loaded. <button type="button" onClick={() => { setLoading(true); setError(""); setRetry(value => value + 1); }}>Try again</button></p> : null}
            {paperGroups.map(group => <section className={styles.paperSection} key={group.label} aria-labelledby={`heading-${group.label.replaceAll(" ", "-")}`}>
              <h2 id={`heading-${group.label.replaceAll(" ", "-")}`}>{group.label}</h2>
              <ul className={styles.list}>{group.items.map((paper: PastPaper) => (
                <li key={paper.id}>
                  <Link className={styles.card} href={`/study/courses/${offeringId}/past-questions/${paper.id}`}>
                    <span className={styles.icon}><FileQuestion size={21} strokeWidth={1.5} aria-hidden="true" /></span>
                    <span className={styles.paperCopy}><span className={styles.title}>{paper.title}</span><small>{paper.questions.length} questions · {paper.answerKeyAvailable ? `${paper.questions.filter(question => question.correct != null).length} answers verified` : "Practice · no answer key"}</small></span>
                    <ChevronRight className={styles.chevron} size={25} strokeWidth={1.7} aria-hidden="true" />
                  </Link>
                </li>
              ))}</ul>
            </section>)}
            {items.length ? <section className={styles.paperSection} aria-labelledby="course-files-heading">
              <h2 id="course-files-heading">Other published question files</h2>
              <ul className={styles.list}>{items.map(item => (
              <li key={item.id}>
                <a className={styles.card} href={`/api/course-materials?offeringId=${encodeURIComponent(offeringId)}&material=${encodeURIComponent(item.id)}`}>
                  <span className={styles.icon}><FileQuestion size={21} strokeWidth={1.5} aria-hidden="true" /></span>
                  <span className={styles.title}>{materialTitle(item.filename)}</span>
                  <ChevronRight className={styles.chevron} size={30} strokeWidth={1.7} aria-hidden="true" />
                </a>
              </li>
              ))}</ul>
            </section> : null}
          </>
        ) : <div className={styles.empty}><FileQuestion size={28} aria-hidden="true" /><strong>No past questions published yet</strong><p>Past papers and course practice sets will appear here when they are available.</p></div>}
    </main>
  );
}
