"""Build year-labelled, source-faithful past-paper questions from reviewed extracts."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEXT = Path(__file__).parent / "text"
OUT = ROOT / "apps/web/data/past-papers.json"
HEADER = re.compile(r"^(?:questions? for\b|section\s+[a-z0-9]+\b|week\s+\d+\b|glad you liked it\b|---\s*(?:page\s+\d+)?\s*$|statistics mcq questions\b|adeleke university\b|faculty of\b|department of\b|course code\b|course title\b|duration\b|instruction\b|complete multiple choice\b|ges 112 \(god in modern society\)|\d(?:st|nd|rd|th) semester examinations?\b|[A-Z]{2,}(?:-[A-Z]+)?\s+\d{3}\s+[–:-])", re.I)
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
        answer_match = re.match(r"(?i)^ANSWER\s*:{1,2}\s*\(?([A-D])\)?(?=\s|$)", line)
        if answer_match:
            answer = answer_match.group(1).upper()
            finish()
            continue
        option_match = re.match(r"^\(?([A-D])(?:\)|[.)])\s*(.*)$", line, re.I)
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


def parse_phy102_exam(path):
    lines = path.read_text(encoding="utf-8-sig", errors="replace").splitlines()
    marker = re.compile(r"(?:^|\s)\(?([A-D])\)?[.)]\s*", re.I)
    pending = []
    questions = []
    for raw in lines:
        line = re.sub(r"^\[[^]]+\]\s*", "", raw).strip()
        if not line or re.match(r"(?i)^QUESTION\s+(?:ONE|TWO|THREE|FOUR|FIVE|SIX)\b", line):
            if line.startswith("QUESTION"):
                break
            continue
        marks = list(marker.finditer(line))
        pending_text = " ".join(pending)
        if marks and any(match.group(1).upper() == "A" for match in marks) and marker.search(pending_text):
            stem = line[:marks[0].start()].strip()
            pending = [stem] if stem else []
            line_to_add = line[marks[0].start():]
        elif not marks and marker.search(pending_text):
            pending = [line]
            line_to_add = ""
        else:
            line_to_add = line
        if line_to_add:
            pending.append(line_to_add)
        combined = " ".join(pending)
        matches = list(marker.finditer(combined))
        if len(matches) != 4 or [match.group(1).upper() for match in matches] != list("ABCD"):
            continue
        prompt = clean_prompt([combined[:matches[0].start()]])
        options = [" ".join(combined[matches[i].end():matches[i + 1].start()].split()) for i in range(3)]
        options.append(" ".join(combined[matches[3].end():].split()))
        if len(prompt) > 16 and len(prompt) < 700 and all(len(option) > 1 for option in options):
            questions.append({"prompt": prompt, "options": options, "correct": None})
        pending = []
    return questions


def parse_inline_probability(path):
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    text = re.sub(r"(?m)^--- page \d+ ---\s*$", "", text)
    questions = []
    chunks = re.split(r"(?im)^\s*MCQ\s+6\.\d+\s*", text)[1:]
    for chunk in chunks:
        markers = list(re.finditer(r"\(([a-d])\)\s*", chunk, re.I))
        if len(markers) != 4 or [marker.group(1).lower() for marker in markers] != list("abcd"):
            continue
        prompt = " ".join(chunk[:markers[0].start()].split())
        options = [" ".join(chunk[markers[index].end():markers[index + 1].start()].split()) for index in range(3)]
        options.append(" ".join(chunk[markers[3].end():].split()))
        if len(prompt) > 12 and all(option for option in options):
            questions.append({"prompt": prompt, "options": options, "correct": None})
    return questions


def main():
    papers = []
    sources = [
        ("PHY 102 · Semester examination · 2016/2017", "2016/2017", "phy-102-2016-2017", "100-level_100_Level_PHY_102_EXAM_16.....17_column_1_.docx.txt", "PHY 102 EXAM 16.....17 column.docx", False, "past", "PHY 102", "General Physics II", 60),
        ("GES 112 · Final examination · 2016", "2016", "ges-112-2016", "100-level_100_Level_GES_112_EXAMS_2016.docx.txt", "GES 112 EXAMS 2016.docx", False, "past", "AUE-GST 102", "God in Modern Society (GES 112 source paper)", 60),
        ("GES 112 · Final examination · 2019 (Extension)", "2019", "ges-112-2019-extension", "100-level_100_Level_GES_112_EXAMS_2019_extension.docx.txt", "GES 112 EXAMS 2019 extension.docx", False, "past", "AUE-GST 102", "God in Modern Society (GES 112 source paper)", 60),
        ("GES 112 · 2nd semester examination · 2021/2022", "2021/2022", "ges-112-2021-2022", "100-level_100_Level_GES_112_GOD_IN_MODERN_SOCIETY_EXAMS_2021_2022_SESSION_1_.txt.txt", "GES 112  GOD IN MODERN SOCIETY EXAMS 2021 2022 SESSION(1).txt", True, "past", "AUE-GST 102", "God in Modern Society (GES 112 source paper)", None),
        ("GST 111 · Communication in English · Practice set", "", "gst-111-practice", "100-level_100_Level_GST_111_QUESTIONS.docx.txt", "GST 111 QUESTIONS.docx", True, "practice", "GST 111", "Communication in English", None),
        ("GST 112 · Nigerian Peoples and Culture · Practice set", "", "gst-112-practice", "100-level_100_Level_Gst_112_obj.docx.txt", "Gst 112 obj.docx", True, "practice", "GST 112", "Nigerian Peoples and Culture", None),
        ("COS 101 · Introduction to Computing · Practice set", "", "cos-101-practice", "100-level_100_Level_COS_MCQ_Questions.docx.txt", "COS MCQ Questions.docx", False, "practice", "COS 101", "Introduction to Computing Sciences", None),
        ("STA 111 · Statistics · Practice set", "", "sta-111-statistics-practice", "100-level_100_Level_526001962-Statistics-Mcq-Questions_251127_184758_1_.pdf.txt", "526001962-Statistics-Mcq-Questions_251127_184758.pdf", False, "practice", "STA 111", "Statistics I", None),
        ("STA 112 · Probability · Practice set", "", "sta-112-probability-practice", "100-level_100_Level_mcq-probability-wiht-correct-answers.pdf.txt", "mcq-probability-wiht-correct-answers.pdf", False, "practice", "STA 112", "Probability and Statistics II", None),
    ]
    for title, year, paper_id, filename, source_filename, has_key, kind, course_code, course_label, duration in sources:
        if course_code == "PHY 102":
            questions = parse_phy102_exam(TEXT / filename)
        elif course_code == "STA 112":
            questions = parse_inline_probability(TEXT / filename)
        else:
            questions = parse_mcqs(TEXT / filename, correct_answers=has_key)
        if course_code == "GST 111":
            questions = [question for question in questions if re.match(r"^\d+\.", question["prompt"])]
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
