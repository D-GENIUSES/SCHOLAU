"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams } from "next/navigation";
import { useCourseOverview, useLesson } from "@scholau/api/react";
import { buildExamFlashcards } from "@/lib/lesson-exam-cards";
import { FlashcardDeck } from "@/components/lesson/flashcard-deck";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { lessonCardText, type ExamFlashcard } from "@/lib/lesson-exam-cards";
import { splitFlashcardBack } from "@scholau/core";

function LessonCards({ lessonId, title }: { lessonId: string; title: string }) {
  const lesson = useLesson(lessonId);
  if (lesson.isPending) return <section className="course-flashcard-group"><h2>{title}</h2><LoadingState label="Loading study cards" variant="course"/></section>;
  if (lesson.isError || !lesson.data) return null;
  const savedCards = lesson.data.flashcards?.filter(card => card.front.trim() && card.back.trim()) ?? [];
  const cards: ExamFlashcard[] = savedCards.length
    ? savedCards.flatMap((card, index) => splitFlashcardBack(card.back).map((back, part) => ({ id: `${lessonId}-saved-${index}-${part}`, front: lessonCardText(card.front), back, tag: "section" as const })))
    : buildExamFlashcards(lesson.data);
  if (!cards.length) return null;
  return <details className="course-flashcard-group"><summary><span><strong>{title}</strong><small>{cards.length} concise notes</small></span><span className="course-flashcard-open">Study</span></summary><FlashcardDeck cards={cards}/></details>;
}

export default function CourseFlashcardsPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const overview = useCourseOverview(offeringId);
  if (overview.isPending) return <LoadingState label="Loading course flashcards" variant="course"/>;
  if (overview.isError || !overview.data) return <ErrorState error={overview.error} title="Could not load course flashcards"/>;
  const modules = overview.data.modules;
  const lessonCount = modules.reduce((total, module) => total + module.lessons.length, 0);
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>{overview.data.course.code}</p><h1>Flashcards</h1><span>Short course notes · grouped by topic</span></header>{lessonCount ? <div className="course-flashcard-list">{modules.map((module, index) => <details className="course-flashcard-module" key={module.id} open={index === 0}><summary><span><strong>{module.title}</strong><small>{module.lessons.length} lessons</small></span><span className="course-flashcard-open">Open topic</span></summary><div className="course-flashcard-module-lessons">{module.lessons.map(lesson => <LessonCards key={lesson.lesson_id} lessonId={lesson.lesson_id} title={lesson.title}/>)}</div></details>)}</div> : <EmptyState title="No lessons yet" description="Flashcards will appear when course lessons are published."/>}</main>;
}
