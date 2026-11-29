"use client";

import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { useParams } from "next/navigation";
import { useCourseOverview, useLesson } from "@scholau/api/react";
import { buildExamFlashcards } from "@/lib/lesson-exam-cards";
import { FlashcardDeck } from "@/components/lesson/flashcard-deck";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";

function LessonCards({ lessonId, title }: { lessonId: string; title: string }) {
  const lesson = useLesson(lessonId);
  if (lesson.isPending) return <section className="course-flashcard-group"><h2>{title}</h2><LoadingState label="Loading study cards" variant="course"/></section>;
  if (lesson.isError || !lesson.data) return null;
  const cards = buildExamFlashcards(lesson.data);
  if (!cards.length) return null;
  return <section className="course-flashcard-group"><div><h2>{title}</h2><p>{cards.length} study cards</p></div><FlashcardDeck cards={cards}/></section>;
}

export default function CourseFlashcardsPage() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const overview = useCourseOverview(offeringId);
  if (overview.isPending) return <LoadingState label="Loading course flashcards" variant="course"/>;
  if (overview.isError || !overview.data) return <ErrorState error={overview.error} title="Could not load course flashcards"/>;
  const lessons = overview.data.modules.flatMap(module => module.lessons.map(lesson => ({ id: lesson.lesson_id, title: lesson.title })));
  return <main className="course-subpage"><Link className="course-subpage-back" href={`/study/courses/${offeringId}`}><ArrowLeft size={18}/> Course</Link><header><p>{overview.data.course.code}</p><h1>Flashcards</h1><span>Study notes grouped by lesson</span></header>{lessons.length ? <div className="course-flashcard-list">{lessons.map(lesson => <LessonCards key={lesson.id} lessonId={lesson.id} title={lesson.title}/>)}</div> : <EmptyState title="No lessons yet" description="Flashcards will appear when course lessons are published."/>}<span className="sr-only"><Layers/></span></main>;
}
