import { briefFlashcardBack, briefFlashcardLabel, splitFlashcardBack, type LessonBlock } from "@scholau/core";

export type ExamFlashcard = {
  id: string;
  front: string;
  back: string;
  tag?: "focus" | "section" | "tip" | "checkpoint" | "diagram" | "recap";
  imagePath?: string;
  imageAlt?: string;
};

export type LessonFlashcardInput = {
  lesson_id: string;
  title: string;
  objective: string;
  blocks: LessonBlock[];
};

function isEditorialText(text: string): boolean {
  return /handwritten key|prompts? the key|these prompts are visible|study prompts?|not scored|keyed (?:definition|answer)|answer key|according to (?:the )?(?:textbook|reading|source)|(?:©|copyright)|all rights reserved|pp\.\s*\d|chapter \d+ (?:of|from)|as (?:shown|described) (?:in|on) (?:the )?(?:figure|diagram|slide)|outside (?:the )?(?:course|lesson)|source material|verbatim from/i.test(
    text,
  );
}

function isSkippedBodyLine(text: string): boolean {
  const trimmed = text.trim();
  return !trimmed || isEditorialText(trimmed);
}

function sectionTopicLabel(heading: string, lessonTitle: string): string {
  const generic = /^(understand the idea|key points|recap|summary|overview|introduction)$/i;
  const topic = (generic.test(heading.trim()) ? lessonTitle : heading).trim().replace(/[.:?]+$/, "");
  return briefFlashcardLabel(topic);
}

function isSectionBreak(block: LessonBlock): boolean {
  return (
    block.type === "heading" ||
    block.type === "checkpoint" ||
    block.type === "image" ||
    (block.type === "callout" && (block.tone === "tip" || block.tone === "warning"))
  );
}

function collectSectionLines(blocks: LessonBlock[], start: number): { lines: string[]; nextIndex: number } {
  const lines: string[] = [];
  let i = start;
  while (i < blocks.length) {
    const block = blocks[i];
    if (!block || isSectionBreak(block)) break;
    if (block.type === "paragraph" && block.text.trim() && !isSkippedBodyLine(block.text)) {
      lines.push(block.text.trim());
    }
    if (block.type === "list") {
      block.items.forEach((item) => {
        if (!isSkippedBodyLine(item)) lines.push(item.trim());
      });
    }
    if (block.type === "callout" && block.text.trim() && block.tone !== "tip" && block.tone !== "warning" && !isEditorialText(block.text)) {
      lines.push(block.text.trim());
    }
    if (block.type === "code" && block.code.trim()) {
      lines.push(`Code: ${block.code.trim()}`);
    }
    i += 1;
  }
  return { lines, nextIndex: i };
}

function pushUnique(cards: ExamFlashcard[], card: ExamFlashcard): boolean {
  if (!card.back.trim() || !card.front.trim()) return false;
  if (cards.some((other) => other.back === card.back && other.front === card.front)) return false;
  cards.push(card);
  return true;
}

function summarizeExamBack(lines: string[], _role?: "definition" | "recap"): string {
  if (!lines.length) return "";
  const clean = lines.map((line) => line.trim()).filter(Boolean);
  if (!clean.length) return "";
  return briefFlashcardBack(clean.join("\n"));
}

function appendTopicNotes(
  cards: ExamFlashcard[],
  lessonId: string,
  topic: string,
  lines: string[],
  tag: ExamFlashcard["tag"],
  idPrefix: string,
  role?: "definition" | "recap",
): void {
  const back = summarizeExamBack(lines, role);
  if (!back) return;
  splitFlashcardBack(back).forEach((part, partIndex) => {
    pushUnique(cards, {
      id: `${lessonId}-${idPrefix}-${partIndex + 1}`,
      front: partIndex ? `${topic} — continued` : topic,
      back: part,
      tag,
    });
  });
}

export function buildExamFlashcards(lesson: LessonFlashcardInput): ExamFlashcard[] {
  const cards: ExamFlashcard[] = [];
  const { blocks, title, lesson_id: lessonId, objective } = lesson;
  let sectionTopic = briefFlashcardLabel(title);
  let index = 0;

  if (objective.trim() && !isEditorialText(objective)) {
    appendTopicNotes(cards, lessonId, briefFlashcardLabel(title), [objective], "focus", "objective");
  }

  while (index < blocks.length) {
    const block = blocks[index];
    if (!block) {
      index += 1;
      continue;
    }

    if (block.type === "heading" && !isEditorialText(block.text)) {
      sectionTopic = sectionTopicLabel(block.text, title);
      const { lines, nextIndex } = collectSectionLines(blocks, index + 1);
      const recap = /^(what to remember|recap|summary)$/i.test(block.text.trim());
      appendTopicNotes(cards, lessonId, sectionTopic, lines, recap ? "recap" : "section", `h-${index}`, recap ? "recap" : "definition");
      index = nextIndex;
      continue;
    }

    if (block.type === "callout" && (block.tone === "tip" || block.tone === "warning") && block.text.trim() && !isEditorialText(block.text)) {
      const body = block.text.trim().replace(/^(common mistake|exam tip|watch out)\s*:\s*/i, "");
      appendTopicNotes(cards, lessonId, sectionTopic || briefFlashcardLabel(block.tone === "warning" ? "Easy to mix up" : "Tip"), [body], "tip", `${block.tone}-${index}`);
      index += 1;
      continue;
    }

    if (block.type === "checkpoint") {
      const note = (block.explanation?.trim() || block.options[block.correct_index]?.trim() || "").trim();
      if (note && !isEditorialText(note)) {
        appendTopicNotes(cards, lessonId, sectionTopic || briefFlashcardLabel("Tip"), [note], "tip", `cp-${index}`);
      }
      index += 1;
      continue;
    }

    if (block.type === "paragraph" && block.text.trim() && !isSkippedBodyLine(block.text)) {
      appendTopicNotes(cards, lessonId, sectionTopic || briefFlashcardLabel(title), [block.text.trim()], "section", `p-${index}`);
    }
    if (block.type === "list") {
      const items = block.items.filter((item) => !isSkippedBodyLine(item));
      if (items.length) appendTopicNotes(cards, lessonId, sectionTopic || briefFlashcardLabel(title), items, "section", `list-${index}`);
    }

    index += 1;
  }

  return cards;
}

/** Keep older saved cards consistent with the lesson wording. */
export function lessonCardText(text: string): string {
  return briefFlashcardLabel(text);
}
