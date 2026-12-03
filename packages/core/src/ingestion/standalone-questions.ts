import { z } from "zod";

export const STANDALONE_QUESTION_RULE = `Every question must stand on its own. Never refer to uploaded, supplied or provided materials, notes, sources, documents, textbooks, lessons, chapters, units, pages or sections (for example "according to the uploaded materials" or "according to chapter X"). Ask about the subject directly. Include all necessary data, passages, diagrams described in words and assumptions in the question itself. Apply this to checkpoints, all question formats, options, model answers and explanations. Preserve meaningful attribution to named authors, laws or theories. Keep source citations only in source_reference metadata. If a source question depends on missing context, omit it rather than inventing context.`;

// Detect references to the teaching source, while allowing subject terms such as
// "source code", "according to Newton" and "a physical document".
export function referencesTeachingSource(text: string): boolean {
  return [
    /\b(?:uploaded|supplied|provided|course|study|lecture|supplementary)\s+(?:source\s+)?(?:materials?|notes?|text|documents?|lessons?|chapters?|handouts?|slides?)\b/i,
    /\b(?:the|this|these|our|your)\s+(?:(?:SDA|supplementary|course)\s+)?(?:notes?|chapters?|handouts?|slides?|textbook)\b/i,
    /\b(?:the|this)\s+lesson(?:['’]s)?\b/i,
    /\bsource\s+\d+\b/i,
    /\b(?:according to|based on|as (?:stated|described|shown|discussed|given|mentioned|explained|presented|taught))\s+(?:in\s+)?(?:the\s+|this\s+)?(?:text|source|passage|materials?|notes?|lessons?|chapters?)\b/i,
    /\b(?:the|this)\s+(?:text|source|passage)\s+(?:states?|suggests?|describes?|defines?|explains?|warns?|highlights?|emphasizes?|mentions?|prints?|names?|labels?|classif\w*|distinguishes?)\b/i,
    /\b(?:in|from|within|on)\s+(?:the\s+|this\s+)?(?:text(?! constructor\b)|source(?! (?:code|language)\b)|passage|chapter|page|section|unit|slide|handout)\b/i,
  ].some((pattern) => pattern.test(text));
}

export const standaloneQuestionText = z.string().refine(
  (text) => !referencesTeachingSource(text),
  "Question content must be self-contained and must not refer to supplied materials, notes or chapters.",
);
