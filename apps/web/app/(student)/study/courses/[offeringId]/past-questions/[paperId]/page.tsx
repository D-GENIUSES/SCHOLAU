"use client";

import Link from "next/link";
import { PracticeCorrection } from "@/components/attempt/practice-correction";
import { indexedCorrectionOptions } from "@scholau/core";
import Image from "next/image";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, Circle, CircleCheck, Flag, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { newRequestKey } from "@scholau/api";
import { celebrateActivity } from "@/lib/celebrate-activity";
import { useCourseOverview, useScholauApi, useProfile } from "@scholau/api/react";
import paperData from "@/data/past-papers.json";
import { pastPaperCourseKey, isPaperAnswerPresent, isPaperQuestionScorable, isPaperAnswerCorrect, type PastPaper, type PaperAnswer } from "@scholau/core";
import styles from "./exam.module.css";

const papers = paperData as PastPaper[];

type Paper = PastPaper;

export default function PastPaperExamPage() {
  const { offeringId, paperId } = useParams<{ offeringId: string; paperId: string }>();
  const overview = useCourseOverview(offeringId);
  const paper = papers.find(item => item.id === paperId) as Paper | undefined;
  const matchesCourse = paper && pastPaperCourseKey(overview.data?.course.code ?? "") === pastPaperCourseKey(paper.courseCode);
  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href={`/study/courses/${offeringId}/past-questions`} aria-label="Back to past questions" className={styles.back}><ArrowLeft size={20} /></Link>
      <div><h1>{matchesCourse ? paper.title : "Past paper"}</h1><p>{matchesCourse ? `${paper.courseCode} · ${paper.kind === "past" ? "Past examination" : "Practice exam"}` : ""}</p></div>
    </header>
    {!paper || (overview.data && !matchesCourse) ? <div className={styles.state}>This past paper is unavailable for this course.</div>
      : overview.isError ? <div className={styles.state}>Your course could not be verified. Return to Study and open this paper from the course page.</div>
        : !overview.data ? <div className={styles.state}>Loading paper…</div>
        : <Exam key={`${offeringId}:${paper.id}`} paper={paper} offeringId={offeringId} />}
  </main>;
}

function Exam({ paper, offeringId }: { paper: Paper; offeringId: string }) {
  const api = useScholauApi();
  const qc = useQueryClient();
  const profile = useProfile();
  const owner = profile.data?.id;
  const [completionId] = useState(newRequestKey);
  const [streakSync, setStreakSync] = useState<"pending" | "saved" | "failed">("pending");
  const savingActivity = useRef(false);
  const [answers, setAnswers] = useState<Record<number, PaperAnswer>>({});
  const [index, setIndex] = useState(0);
  const [ended, setEnded] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    if (ended) return;
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [ended, startedAt]);

  const question = paper.questions[index];
  const unit = paper.responseUnit === "part" ? "Part" : "Question";
  const units = paper.responseUnit === "part" ? "Parts" : "Questions";
  const answered = Object.values(answers).filter(isPaperAnswerPresent).length;
  const syncActivity = useCallback(async () => {
    if (!answered || savingActivity.current || streakSync === "saved") return;
    savingActivity.current = true;
    try {
      await api.recordPastPaperActivity({ completionId, offeringId, paperId: paper.id, answered });
      await celebrateActivity(api, qc, `past-paper:${completionId}`, owner);
      setStreakSync("saved");
    } catch { setStreakSync("failed"); }
    finally { savingActivity.current = false; }
  }, [answered, api, completionId, offeringId, paper.id, owner, qc, streakSync]);
  useEffect(() => {
    if (!ended || !answered || streakSync !== "pending") return;
    const timer = setTimeout(() => void syncActivity(), 0);
    return () => clearTimeout(timer);
  }, [ended, answered, streakSync, syncActivity]);
  useEffect(() => {
    if (!ended || streakSync === "saved") return;
    const retry = () => void syncActivity();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [ended, streakSync, syncActivity]);
  const scoredQuestions = paper.questions.filter(isPaperQuestionScorable).length;
  const remaining = paper.durationMinutes ? Math.max(0, paper.durationMinutes * 60 - elapsed) : null;
  const timeExpired = remaining === 0;
  const score = paper.questions.reduce((total, item, questionIndex) => total + (isPaperAnswerCorrect(item, answers[questionIndex]) ? 1 : 0), 0);
  const select = (questionIndex: number) => setIndex(Math.max(0, Math.min(paper.questions.length - 1, questionIndex)));
  const keyNav = (event: KeyboardEvent<HTMLButtonElement>, questionIndex: number) => {
    if (event.key === "ArrowRight") { event.preventDefault(); select(questionIndex + 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); select(questionIndex - 1); }
  };
  const end = () => { setEnded(true); setConfirmEnd(false); setShowResult(true); };
  if (ended) return <section className={styles.result} aria-live="polite">
    <span className={styles.resultIcon}><Check size={25} /></span>
    <h2>Exam ended</h2>
    {streakSync === "failed" ? <p role="status">Reconnect to update your streak. <button type="button" onClick={() => void syncActivity()}>Retry</button></p> : null}
    <p>{answered} of {paper.questions.length} answered · {formatTime(elapsed)}</p>
    {scoredQuestions ? <><strong className={styles.score}>{score} / {scoredQuestions}</strong>{scoredQuestions < paper.questions.length ? <p>Only objective questions with verified answers are included in the score. Written answers require self-assessment.</p> : null}</> : <p>This attempt has no automatically graded questions. Review the available solutions to assess your written answers.</p>}
    <div className={styles.resultActions}><button type="button" onClick={() => { setEnded(false); setShowResult(true); select(0); }}>Review answers</button><Link href={`/study/courses/${offeringId}/past-questions`}>Back to papers</Link></div>
  </section>;
  if (!question) return <div className={styles.state}>This paper has no readable questions.</div>;
  return <>
    <div className={styles.examBar}>
      <span className={styles.time}><Circle size={13} /> {remaining == null ? `Practice · ${formatTime(elapsed)}` : `Time left · ${formatTime(remaining)}`}</span>
      <button type="button" className={styles.endButton} onClick={() => setConfirmEnd(true)}>End Exam</button>
    </div>
    {timeExpired ? <p className={styles.timeUp} role="status">Time is up. End the exam to review your answers.</p> : null}
    <p className={styles.progress}>{unit} {index + 1} of {paper.questions.length}<span>{answered} answered</span></p>
    <section className={styles.questionCard} aria-labelledby="question-prompt">
      <p className={styles.questionNumber}>{unit.toUpperCase()} {String(index + 1).padStart(2, "0")}</p>
      <h2 id="question-prompt">{question.prompt}</h2>
      {question.sourceImage ? paper.responseUnit === "part" ? <figure className={styles.sourceFigure}>
        <a href={question.sourceImage.src} target="_blank" rel="noopener noreferrer" aria-label="Open original question page at full size">
          <Image src={question.sourceImage.src} alt={question.sourceImage.alt} width={question.sourceImage.width} height={question.sourceImage.height} unoptimized className={styles.sourceImage} />
        </a><figcaption>Original questions · Select the page to zoom. Number your answers as printed.</figcaption>
      </figure> : <details className={styles.originalPage}><summary>View original question page</summary><a href={question.sourceImage.src} target="_blank" rel="noopener noreferrer"><Image src={question.sourceImage.src} alt={question.sourceImage.alt} width={question.sourceImage.width} height={question.sourceImage.height} unoptimized className={styles.sourceImage} /></a></details> : null}
      {question.marks ? <p>{question.marks} marks · {question.type === "written" ? "Self-assessment" : ""}</p> : null}
      {question.type === "written" || question.type === "fill_in_gap" ? <div className={styles.writtenAnswer}>
        <label htmlFor="paper-response">{question.type === "written" ? (paper.responseUnit === "part" ? "Your answers for this part" : "Your answer") : "Complete the blank"}</label>
        {question.type === "written" ? <textarea id="paper-response" rows={7} maxLength={20000} value={typeof answers[index] === "string" ? answers[index] : ""} disabled={timeExpired || showResult} onChange={event => setAnswers(previous => ({ ...previous, [index]: event.target.value }))} />
          : <input id="paper-response" autoComplete="off" maxLength={1000} value={typeof answers[index] === "string" ? answers[index] : ""} disabled={timeExpired || showResult} onChange={event => setAnswers(previous => ({ ...previous, [index]: event.target.value }))} />}
        {showResult && question.type === "fill_in_gap" && isPaperQuestionScorable(question) ? <p>{isPaperAnswerCorrect(question, answers[index]) ? "Correct" : "Incorrect"} · Accepted answer: {question.acceptedAnswers?.join(" / ")}</p> : null}
      </div> : <div className={styles.options} role="group" aria-label="Answer options">
        {question.options.map((option, optionIndex) => {
          const selected = answers[index] === optionIndex;
          const correct = showResult && question.correct === optionIndex;
          const wrong = showResult && selected && question.correct != null && !correct;
          return <button key={`${index}-${optionIndex}`} type="button" className={styles.option} data-selected={selected || undefined} data-correct={correct || undefined} data-wrong={wrong || undefined} aria-pressed={selected} disabled={timeExpired || showResult} onClick={() => setAnswers(previous => ({ ...previous, [index]: optionIndex }))}>
            <span className={styles.optionLetter}>{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span>{selected ? <CircleCheck className={styles.optionCheck} size={17} /> : null}
          </button>;
        })}
      </div>}
      {showResult && question.type !== "written" && question.type !== "fill_in_gap" && question.correct != null ? <p className={styles.answerNotice}><Check size={16} /> Correct answer: {String.fromCharCode(65 + question.correct)}</p> : null}
      {showResult && (question.solution || (question.type === "written" && question.rubric)) ? <div className={styles.solution}>
        <h3>{question.solution?.provenance === "official" ? "Solution / marking guide" : "Study explanation"}</h3>
        <p>{question.solution?.text}</p>
        {question.type === "written" ? <><p>{question.rubric}</p><p>Compare your response with this guide. Written answers are not automatically graded.</p></> : null}
      </div> : showResult && question.type === "written" ? <p>No verified solution is available. This written answer is not automatically graded.</p> : null}
      {showResult && question.type !== "written" && question.type !== "fill_in_gap" && question.correct != null ? <PracticeCorrection correction={{ option_explanations: question.option_explanations, note_references: question.note_references }} options={indexedCorrectionOptions(question.options)} correctOptionId={String(question.correct)} selectedOptionId={typeof answers[index] === "number" ? String(answers[index]) : null} showUnanswered /> : null}
      {showResult && (question.type === "written" || question.type === "fill_in_gap") ? <PracticeCorrection correction={{ note_references: question.note_references }} /> : null}
      <nav className={styles.nextRow} aria-label="Question navigation">
        <button type="button" className={styles.previous} disabled={index === 0} onClick={() => select(index - 1)}>Previous</button>
        <button type="button" className={styles.next} onClick={() => select(index + 1)} disabled={index === paper.questions.length - 1}>Next <span aria-hidden>→</span></button>
      </nav>
    </section>
    <section className={styles.questionMap} aria-label={`All ${units.toLowerCase()}`}>
      <h2>{units} <span>{answered}/{paper.questions.length}</span></h2>
      <ol>{paper.questions.map((_, questionIndex) => <li key={questionIndex}><button type="button" onClick={() => select(questionIndex)} onKeyDown={event => keyNav(event, questionIndex)} aria-label={`${unit} ${questionIndex + 1}${isPaperAnswerPresent(answers[questionIndex]) ? ", answered" : ", unanswered"}`} aria-current={index === questionIndex ? "step" : undefined} data-answered={isPaperAnswerPresent(answers[questionIndex]) || undefined}>{isPaperAnswerPresent(answers[questionIndex]) ? <Check size={12} /> : questionIndex + 1}</button></li>)}</ol>
    </section>
    {confirmEnd ? <div className={styles.scrim} role="presentation" onMouseDown={(event: MouseEvent<HTMLDivElement>) => { if (event.target === event.currentTarget) setConfirmEnd(false); }}><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="end-title"><button className={styles.closeDialog} type="button" aria-label="Close" onClick={() => setConfirmEnd(false)}><X size={18} /></button><Flag size={20} /><h2 id="end-title">End this exam?</h2><p>{paper.answerKeyAvailable ? `${answered} of ${paper.questions.length} ${units.toLowerCase()} answered. You can review your answers before leaving.` : "Written answers require self-assessment. Only objective questions with verified answers receive an automatic score."}</p><div><button type="button" className={styles.cancel} onClick={() => setConfirmEnd(false)}>Keep going</button><button type="button" className={styles.finish} onClick={end}>End exam</button></div></section></div> : null}
  </>;
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
