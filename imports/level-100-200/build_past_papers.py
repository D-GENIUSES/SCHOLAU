"""Build year-labelled, source-faithful past-paper questions from reviewed extracts."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEXT = Path(__file__).parent / "text"
OUT = ROOT / "apps/web/data/past-papers.json"
LEVEL_100 = {
    "AUE-CSC 104", "AUE-GST 100", "AUE-GST 101", "AUE-GST 102", "BIO 101", "CHM 101",
    "COS 101", "COS 102", "GST 111", "GST 112", "MTH 101", "MTH 102", "PHY 101",
    "PHY 102", "PHY 107", "PHY 108", "STA 111", "STA 112",
}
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


def normalize_bank_question(item, *, first_option_is_key=False):
    prompt = " ".join(str(item.get("prompt", "")).split())
    raw_options = item.get("options")
    if isinstance(raw_options, list) and raw_options and isinstance(raw_options[0], dict):
        raw_options = [option.get("body", "") for option in sorted(raw_options, key=lambda option: option.get("label", ""))]
    if not isinstance(raw_options, list):
        raw_options = [item.get(f"option_{letter}") for letter in "abcd"]
    options = [" ".join(str(option or "").split()) for option in raw_options]
    if len(options) != 4 or not prompt or any(not option for option in options):
        return None
    key = item.get("correct_option", item.get("correct"))
    if isinstance(key, str):
        key = key.strip().upper()
        key = "ABCD".index(key) if key in "ABCD" else None
    elif isinstance(key, int) and key not in range(4):
        key = None
    if key is None and first_option_is_key:
        key = 0
    return {"prompt": prompt, "options": options, "correct": key}


def append_practice(papers, *, course_code, course_label, paper_id, title, source, source_reference, rows, first_option_is_key=False):
    if not isinstance(rows, list):
        return
    questions = []
    seen = set()
    for item in rows:
        question = normalize_bank_question(item, first_option_is_key=first_option_is_key)
        if question is None:
            continue
        identity = (question["prompt"].casefold(), tuple(option.casefold() for option in question["options"]))
        if identity in seen:
            continue
        seen.add(identity)
        questions.append(question)
    if not questions:
        return
    papers.append({
        "id": paper_id, "courseCode": course_code, "courseLabel": course_label, "kind": "practice",
        "title": title, "year": "", "source": source, "sourceReference": source_reference,
        "answerKeyAvailable": any(question["correct"] is not None for question in questions),
        "durationMinutes": None, "questions": questions,
    })


def fos_bank_rows(path):
    sql = path.read_text(encoding="utf-8")
    marker = "$questions$["
    start = sql.index(marker) + len("$questions$")
    end = sql.index("]$questions$", start) + 1
    return json.loads(sql[start:end])


def load_json_rows(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    return data if isinstance(data, list) else []


def generated_practice(course_code, course_label, questions):
    return {
        "id": f"{re.sub(r'[^a-z0-9]+', '-', course_code.lower()).strip('-')}-original-practice",
        "courseCode": course_code,
        "courseLabel": course_label,
        "kind": "practice",
        "title": f"{course_code} · Original practice set",
        "year": "",
        "source": "ScholAu original practice set (not a past examination)",
        "sourceReference": "Original practice questions written for ScholAu; not an archived past paper.",
        "answerKeyAvailable": True,
        "durationMinutes": None,
        "questions": questions,
    }


def original_question(prompt, options, correct):
    return {"prompt": prompt, "options": options, "correct": correct}


def append_missing_course_practice(papers):
    library = [
        original_question("What is the main purpose of a library catalogue?", ["To help users find library resources", "To record students’ attendance", "To issue examination results", "To replace every textbook"], 0),
        original_question("An OPAC is a library catalogue that can be searched…", ["Online through a computer or device", "Only by asking a security officer", "Only from printed newspapers", "After a book has been withdrawn"], 0),
        original_question("A call number on a book mainly helps a reader to…", ["Locate the item on the shelves", "Know its purchase price", "Identify the author’s address", "Check the library opening hours"], 0),
        original_question("Which source is most likely to be a primary source?", ["A researcher’s original report of an experiment", "A textbook summarising several studies", "An encyclopedia entry", "A review article describing other work"], 0),
        original_question("A journal is usually published as…", ["A periodical with issues or volumes", "A single library membership card", "A shelf classification number", "A list of overdue books"], 0),
        original_question("Why should a student cite a source?", ["To identify the source of borrowed ideas or evidence", "To make the essay longer", "To avoid reading the source", "To replace the bibliography"], 0),
        original_question("Using another person’s words or ideas without acknowledgement is…", ["Plagiarism", "Classification", "Circulation", "Abstracting"], 0),
        original_question("Which reference source is best for checking a word’s meaning?", ["Dictionary", "Atlas", "Yearbook", "Directory"], 0),
        original_question("A keyword search is useful when a student wants to…", ["Find resources containing a subject term", "Borrow a book without a library record", "Change a book’s call number", "Renew every item automatically"], 0),
        original_question("The bibliography of an academic paper usually lists…", ["Sources consulted or cited in the work", "All students in the class", "The library’s opening schedule", "The author’s examination marks"], 0),
    ]
    student_life = [
        original_question("Which habit best supports steady progress in a new semester?", ["Planning regular study time each week", "Waiting until every deadline is near", "Skipping feedback on assignments", "Studying only when friends are free"], 0),
        original_question("Academic integrity means…", ["Doing and presenting academic work honestly", "Copying work if the deadline is close", "Sharing answers during a closed exam", "Removing citations from borrowed ideas"], 0),
        original_question("If a student is struggling with a course, a useful first step is to…", ["Ask the lecturer or an appropriate student-support service for help", "Stop attending every class", "Submit another student’s work", "Ignore the course until exams"], 0),
        original_question("A realistic weekly study plan should include…", ["Classes, study periods, breaks, and deadlines", "Only leisure activities", "One study session for the entire semester", "Deadlines without any preparation time"], 0),
        original_question("Constructive group work depends most on…", ["Clear roles and respectful communication", "One member doing every task secretly", "Avoiding agreed deadlines", "Withholding useful information"], 0),
        original_question("When using a classmate’s idea in an assignment, a student should…", ["Acknowledge the contribution and follow the course rules", "Present it as entirely their own", "Delete the original notes", "Use it only if the classmate is absent"], 0),
        original_question("A student ID is primarily used to…", ["Identify a student when accessing university services", "Replace every course registration", "Record a student’s private passwords", "Guarantee a particular grade"], 0),
        original_question("Which action is a responsible way to manage a deadline?", ["Break the work into steps and start early", "Wait until the last hour to begin", "Submit an unrelated file", "Ignore instructions about submission"], 0),
        original_question("A respectful classroom discussion should…", ["Allow others to speak and respond to ideas politely", "Interrupt every different opinion", "Mock questions from classmates", "Prevent students from asking for clarification"], 0),
        original_question("If a student is unsure about a university rule, they should…", ["Check an official handbook or ask the relevant office", "Rely only on an old rumour", "Assume the rule does not apply", "Ask an unrelated social media account"], 0),
    ]
    practical_physics = [
        original_question("Why should a student repeat a measurement several times?", ["To reduce the effect of random variation", "To change the unit", "To make the instrument more precise", "To remove the need to record results"], 0),
        original_question("The gradient of a graph of voltage V against current I for an ohmic resistor represents…", ["Resistance", "Charge", "Power only", "Frequency"], 0),
        original_question("For a pendulum experiment, the period is found by…", ["Dividing the total time for several oscillations by their number", "Multiplying the length by the number of oscillations", "Adding the mass to the stopwatch reading", "Dividing the number of oscillations by the length"], 0),
        original_question("A zero error is present when an instrument…", ["Shows a non-zero reading when the true quantity is zero", "Has been used more than once", "Measures a quantity in SI units", "Is placed on a level bench"], 0),
        original_question("The SI unit of length is the…", ["Metre", "Litre", "Second", "Newton"], 0),
        original_question("When drawing an experimental graph, the independent variable is usually placed on the…", ["Horizontal axis", "Vertical axis", "Title line", "Legend only"], 0),
        original_question("A best-fit line should generally…", ["Show the overall trend of the plotted data", "Join every point with sharp corners", "Be forced through every outlier", "Be drawn without using the measured points"], 0),
        original_question("The least count of a measuring instrument describes its…", ["Smallest scale interval it can resolve", "Largest value ever measured", "Mass", "Power source"], 0),
        original_question("In an experiment, recording units beside measured values helps to…", ["Make the quantities and calculations interpretable", "Increase the measured value", "Remove experimental uncertainty", "Replace the apparatus"], 0),
        original_question("A suitable way to report a measured value is to include…", ["A numerical result with its unit and appropriate precision", "A number without a unit in every case", "Only the apparatus brand", "An estimate unrelated to the readings"], 0),
    ]
    existing = {paper["courseCode"] for paper in papers}
    for code, label, questions in [
        ("AUE-GST 100", "Students Life Seminar", student_life),
        ("AUE-GST 101", "Use of Library", library),
        ("PHY 108", "General Practical Physics II", practical_physics),
    ]:
        if code not in existing:
            papers.append(generated_practice(code, label, questions))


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

    source_path = "supabase/migrations/20261110100100_fos_100_200_practice_banks.sql"
    fos_rows = fos_bank_rows(ROOT / source_path)
    course_labels = {
        "BIO 101": "General Biology I", "CHM 101": "General Chemistry I", "COS 102": "Problem Solving",
        "MTH 101": "Elementary Mathematics I", "MTH 102": "Elementary Mathematics II",
        "PHY 101": "General Physics I", "PHY 107": "General Practical Physics I",
        "AUE-CSC 104": "Computer Hardware", "STA 111": "Descriptive Statistics", "STA 112": "Probability and Statistics II",
    }
    for code in ("CHM 101", "MTH 101", "PHY 101", "PHY 107"):
        rows = [row for row in fos_rows if row.get("course") == code]
        append_practice(
            papers, course_code=code, course_label=course_labels[code],
            paper_id=f"{code.lower().replace(' ', '-')}-source-practice", title=f"{code} · Source-linked practice set",
            source="Faculty of Science course practice bank", source_reference=source_path,
            rows=rows, first_option_is_key=True,
        )

    bank_specs = [
        ("BIO 101", "supabase/content/bio-101-chapters-1-7-questions-20261101.json", "supabase/content/bio-101-chapters-1-7-questions-20261101.json", "BIO 101 · Biology practice bank"),
        ("COS 102", "imports/level-100-200/prepared/questions.json", "imports/level-100-200/prepared/questions.json", "COS 102 · Source-linked practice set"),
        ("AUE-CSC 104", "imports/level-100-200/prepared/questions.json", "imports/level-100-200/prepared/questions.json", "AUE-CSC 104 · Source-linked practice set"),
        ("MTH 102", "supabase/content/computer-science-20261018/questions.json", "supabase/content/computer-science-20261018/questions.json", "MTH 102 · Source-linked practice set"),
    ]
    for code, filename, source_reference, title in bank_specs:
        rows = [row for row in load_json_rows(ROOT / filename) if row.get("course_code", code) == code]
        append_practice(
            papers, course_code=code, course_label=course_labels[code],
            paper_id=f"{code.lower().replace(' ', '-')}-curated-practice", title=title,
            source=filename.rsplit("/", 1)[-1], source_reference=source_reference, rows=rows,
        )

    append_missing_course_practice(papers)
    covered = {paper["courseCode"] for paper in papers}
    missing = sorted(LEVEL_100 - covered)
    if missing:
        raise ValueError(f"No past-question or practice set is configured for 100 Level courses: {', '.join(missing)}")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(papers, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "papers": len(papers),
        "courses": len({paper["courseCode"] for paper in papers}),
        "questions": sum(len(paper["questions"]) for paper in papers),
        "output": str(OUT),
    }))


if __name__ == "__main__":
    main()
