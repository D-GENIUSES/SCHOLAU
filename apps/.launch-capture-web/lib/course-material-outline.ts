import type { CourseModule } from "@scholau/api";

/** Source filenames and photo references belong to editorial evidence, not navigation. */
export function materialTitle(title: string, fallback: string): string {
  return title
    .replace(/\.(?:pdf|docx?|pptx?|jpe?g|png|webp|txt)$/i, "")
    .replace(/\b(?:photo|foto|scan|img|image)[\s_-]*\d+[a-z]?\b/gi, "")
    .replace(/[_]+/g, " ")
    .replace(/^[\s:;|–—-]+|[\s:;|–—-]+$/g, "")
    .replace(/\s+/g, " ").trim() || fallback;
}

export function courseMaterialOutline(modules: CourseModule[]) {
  return [...modules].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)).map((module, index) => {
    const title = materialTitle(module.title, `Topic ${index + 1}`);
    return {
      ...module, title,
      lessons: [...module.lessons].sort((a, b) => a.position - b.position || a.lesson_id.localeCompare(b.lesson_id)).map((lesson, lessonIndex) => ({
        ...lesson,
        title: materialTitle(lesson.title, `${title} · Lesson ${lessonIndex + 1}`),
        progress: lesson.state === "completed" ? 100 : 0,
      })),
    };
  }).filter(module => module.lessons.length > 0);
}
