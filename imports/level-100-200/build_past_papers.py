"""Build year-labelled, source-faithful past-paper questions from reviewed extracts."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEXT = Path(__file__).parent / "text"
OUT = ROOT / "apps/web/data/past-papers.json"
HEADER = re.compile(r"^(?:questions? for\b|section\s+[a-z0-9]+\b|adeleke university\b|faculty of\b|department of\b|course code\b|course title\b|duration\b|instruction\b|complete multiple choice\b|ges 112 \(god in modern society\)|\d(?:st|nd|rd|th) semester examinations?\b|[A-Z]{2,}(?:-[A-Z]+)?\s+\d{3}\s+[–:-])", re.I)
NON_QUESTION = re.compile(r"\b(?:answers?\s+\d|correct answer|explanation:?)\b", re.I)


def clean_prompt(lines):
    kept = [line for line in lines if not HEADER.search(line.strip()) and "ADELEKE UNIVERSITY" not in line.upper()]
    return " ".join(" ".join(kept).split())


def parse_mcqs(path, *, correct_answers):
    lines = path.read_text(encoding="utf-8-sig", errors="replace").splitlines()
    questions = []
    prompt = []
    options = []
    answer = None
    current = None

    def finish():
        nonlocal prompt, options, answer, current
        clean = clean_prompt(prompt)
        if len(options) == 4 and len(clean) > 8 and not NON_QUESTION.search(clean):
            key = answer if correct_answers else None
            questions.append({
                "prompt": clean,
                "options": [" ".join(value.split()) for value in options],
                "correct": "ABCD".index(key) if isinstance(key, str) and key in "ABCD" else None,
            })
        prompt, options, answer, current = [], [], None, None

    for raw in lines:
        line = re.sub(r"^\[[^]]+\]\s*", "", raw).strip()
        if not line:
            continue
        answer_match = re.match(r"(?i)^ANSWER\s*:{1,2}\s*([A-D])\b", line)
        if answer_match:
            answer = answer_match.group(1).upper()
            finish()
            continue
        option_match = re.match(r"^\(?([A-D])\)?[.)]\s*(.*)$", line, re.I)
        if option_match:
            label, text = option_match.group(1).upper(), option_match.group(2).strip()
            if label == "A" and current is not None:
                finish()
            if label == "A":
                current = "A"
            if current is not None:
                expected = "ABCD"[len(options)] if len(options) < 4 else None
                if label == expected:
                    options.append(text)
                elif options:
                    options[-1] = f"{options[-1]} {line}"
            else:
                prompt.append(line)
            continue
        if current is not None and len(options) == 4:
            finish()
            prompt.append(line)
        elif current is None:
            prompt.append(line)
        elif options:
            options[-1] = f"{options[-1]} {line}"
    finish()
    if not questions:
        marker = re.compile(r"\(([A-D])\)\s*", re.I)
        for raw in lines:
            line = re.sub(r"^\[[^]]+\]\s*", "", raw).strip()
            matches = list(marker.finditer(line))
            if len(matches) != 4 or [m.group(1).upper() for m in matches] != list("ABCD"):
                continue
            prompt = clean_prompt([line[:matches[0].start()]])
            options = [" ".join(line[matches[i].end():matches[i + 1].start()].split()) for i, m in enumerate(matches[:3])]
            options.append(" ".join(line[matches[3].end():].split()).rstrip("."))
            if len(prompt) > 8 and not NON_QUESTION.search(prompt) and all(options):
                questions.append({"prompt": prompt, "options": options, "correct": None})
    return questions


def main():
    papers = []
    sources = [
        ("GES 112 · Final examination · 2016", "2016", "ges-112-2016", "100-level_100_Level_GES_112_EXAMS_2016.docx.txt", "GES 112 EXAMS 2016.docx", False, "past", "AUE-GST 102", "God in Modern Society (GES 112 source paper)", 60),
        ("GES 112 · Final examination · 2019 (Extension)", "2019", "ges-112-2019-extension", "100-level_100_Level_GES_112_EXAMS_2019_extension.docx.txt", "GES 112 EXAMS 2019 extension.docx", False, "past", "AUE-GST 102", "God in Modern Society (GES 112 source paper)", 60),
        ("GES 112 · 2nd semester examination · 2021/2022", "2021/2022", "ges-112-2021-2022", "100-level_100_Level_GES_112_GOD_IN_MODERN_SOCIETY_EXAMS_2021_2022_SESSION_1_.txt.txt", "GES 112  GOD IN MODERN SOCIETY EXAMS 2021 2022 SESSION(1).txt", True, "past", "AUE-GST 102", "God in Modern Society (GES 112 source paper)", None),
        ("GST 111 · Communication in English · Practice set", "", "gst-111-practice", "100-level_100_Level_GST_111_QUESTIONS.docx.txt", "GST 111 QUESTIONS.docx", True, "practice", "GST 111", "Communication in English", None),
        ("COS 101 · Introduction to Computing · Practice set", "", "cos-101-practice", "100-level_100_Level_COS_MCQ_Questions.docx.txt", "COS MCQ Questions.docx", False, "practice", "COS 101", "Introduction to Computing Sciences", None),
    ]
    for title, year, paper_id, filename, source_filename, has_key, kind, course_code, course_label, duration in sources:
        questions = parse_mcqs(TEXT / filename, correct_answers=has_key)
        if not questions:
            raise ValueError(f"No complete multiple-choice questions extracted from {source_filename}")
        papers.append({
            "id": paper_id,
            "courseCode": course_code,
            "courseLabel": course_label,
            "kind": kind,
            "title": title,
            "year": year,
            "source": filename.removeprefix("100-level_100_Level_"),
            "sourceReference": f"imports/level-100-200/raw/100-level/100 Level/{source_filename}",
            "answerKeyAvailable": has_key,
            "durationMinutes": duration,
            "questions": questions,
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(papers, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"papers": len(papers), "questions": {paper["year"]: len(paper["questions"]) for paper in papers}, "output": str(OUT)}))


if __name__ == "__main__":
    main()
