/** Explanations are feedback, never part of the selectable answer text. */
export type CourseNoteReference = {
  lesson_id: string;
  lesson_version_id: string;
  section_id: string;
};

export type ResolvedCourseNote = CourseNoteReference & {
  lesson_title: string;
  section_title: string;
};

export type PracticeCorrection = {
  explanation?: string | null;
  steps?: string[] | null;
  option_explanations?: Record<string, string>;
  note_references?: CourseNoteReference[];
};

/** Index IDs are assigned before shuffling and scoped to an immutable question. */
export function indexedCorrectionOptions(options: readonly string[]) {
  return options.map((body, index) => ({ id: String(index), body }));
}

export function hasCompleteOptionExplanations(ids: readonly string[], explanations?: Record<string, string>): boolean {
  return ids.length > 0 && ids.every(id => typeof explanations?.[id] === "string" && explanations[id]!.trim().length > 0);
}

/** Ordinal IDs are stable within an immutable lesson version; explicit IDs survive editing. */
export function lessonSectionId(block: { section_id?: string }, index: number): string {
  return block.section_id || `section-${index + 1}`;
}

export function courseNoteHref(note: CourseNoteReference): string {
  return `/study/lessons/${encodeURIComponent(note.lesson_id)}?version=${encodeURIComponent(note.lesson_version_id)}&section=${encodeURIComponent(note.section_id)}#${encodeURIComponent(note.section_id)}`;
}
