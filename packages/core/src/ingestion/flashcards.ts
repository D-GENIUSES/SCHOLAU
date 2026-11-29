const FLASHCARD_CHUNK_TARGET = 180;
const FRONT_LIMIT = 96;

export function stripFlashcardPrefixes(text: string): string {
  return text
    .replace(/^Exam focus\s*:\s*/i, "")
    .replace(/^Explain for exams\s*:\s*/i, "")
    .replace(/^In exams, (?:focus on|expect clear points on this topic)\s*:\s*/i, "")
    .trim();
}

/** Topic label for note-style cards (no forced question mark). */
export function briefFlashcardLabel(text: string): string {
  const cleaned = stripFlashcardPrefixes(text).replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (cleaned.length <= FRONT_LIMIT) return cleaned;
  const cut = cleaned.slice(0, FRONT_LIMIT - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
}

/** Short question side — one line, fits the card. */
export function briefFlashcardFront(text: string): string {
  const cleaned = stripFlashcardPrefixes(text).replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (cleaned.length <= FRONT_LIMIT) return cleaned;
  const questionMark = cleaned.indexOf("?");
  if (questionMark >= 24 && questionMark < FRONT_LIMIT) return cleaned.slice(0, questionMark + 1);
  const cut = cleaned.slice(0, FRONT_LIMIT - 1);
  const space = cut.lastIndexOf(" ");
  const clipped = `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
  return clipped.endsWith("?") ? clipped : `${clipped.replace(/[.…]+$/u, "")}?`;
}

/** Normalize note text without dropping words, points, or list entries. */
export function briefFlashcardBack(text: string): string {
  return stripFlashcardPrefixes(text)
    .split(/\n+/)
    .map((line) => line.replace(/^(\d+[.)]|[-*]|[•])\s+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Split at sentence or existing list boundaries; an indivisible long sentence stays complete. */
export function splitFlashcardBack(text: string, target = FLASHCARD_CHUNK_TARGET): string[] {
  const normalized = briefFlashcardBack(text);
  if (!normalized) return [];
  const units = normalized.split("\n").flatMap((line, lineIndex) => {
    const sentences = line.split(/(?<=[.!?])\s+/).filter(Boolean);
    return (sentences.length ? sentences : [line]).map((value, sentenceIndex) => ({
      value,
      breakBefore: lineIndex > 0 && sentenceIndex === 0,
    }));
  });
  const chunks: string[] = [];
  let current = "";
  for (const unit of units) {
    const next = current ? `${current}${unit.breakBefore ? "\n" : " "}${unit.value}` : unit.value;
    if (current && next.length > target) {
      chunks.push(current);
      current = unit.value;
    } else current = next;
  }
  if (current) chunks.push(current);
  return chunks;
}

/** Numbered working for a calculation. Ordinary explanations stay as one paragraph. */
export function solutionLines(explanation: string | null | undefined, steps?: string[] | null): string[] {
  const given = (steps ?? []).map((step) => step.trim()).filter(Boolean);
  if (given.length) return given;
  const text = (explanation ?? "").trim();
  if (!text || !/\\\[|\\\(|\bstep\s+\d|[=≈≠≤≥]|[+\-×÷*/]\s*\d|\d+\s*[+\-×÷*/]/i.test(text)) return [];
  const parts = text
    .split(/\n+|(?<=[.!?])\s+(?=(?:Step\s+\d|\d+[.)]\s))|(?<=[.!?])\s+/)
    .map((part) => part.replace(/^\d+[.)]\s*/, "").replace(/^step\s+\d+[:.)-]?\s*/i, "").trim())
    .filter((part) => part.length > 1);
  return parts.length >= 2 ? parts : [];
}
