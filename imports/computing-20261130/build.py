"""Build source-linked, idempotent course bundles and source-faithful papers."""
import hashlib
import json
from pathlib import Path
import re
from teaching import TOPICS
from automata import FORMAL, ALTERNATE
from resolutions import apply_resolutions

ROOT = Path(__file__).resolve().parents[2]
INTAKE = ROOT / '.content-sync/computing-20261130'
OUT = ROOT / 'supabase/content/computing-20261130'
OUT.mkdir(parents=True, exist_ok=True)
inventory = json.loads((INTAKE / 'inventory.json').read_text(encoding='utf-8'))
materials = inventory['materials']
pending = []

def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def source(prefix):
    matches = [x for x in materials if x['filename'].startswith(prefix)]
    assert len(matches) == 1, (prefix, len(matches))
    return matches[0]

def pages(item):
    return json.loads((INTAKE / 'extracted' / (item['sha256'] + '.json')).read_text(encoding='utf-8'))

def ref(item, page):
    return {'sha256': item['sha256'], 'filename': item['filename'], 'page': page}

def citation(item, page):
    return f"{item['filename']}, page/slide {page} [SHA-256 {item['sha256']}]"

def page_for(item, phrase):
    found = next((p for p in pages(item) if phrase.casefold() in p['text'].casefold()), None)
    assert found, (item['filename'], phrase)
    return found['page']

def slug(value):
    return re.sub('[^a-z0-9]+', '-', value.lower()).strip('-')

bundles = []
practice_papers = []
for course, topics in TOPICS.items():
    lessons, questions, paper_questions = [], [], []
    for i, (title, prefix, phrase, explanation, example, summary, prompt, answer, distractors) in enumerate(topics, 1):
        item = source(prefix)
        page = page_for(item, phrase)
        proof = citation(item, page)
        key = f'computing-20261130-{slug(course)}-{i}'
        options = [answer, *distractors]
        # Rotate the correct position; stable output avoids a bank of all-A answers.
        offset = i % len(options)
        options = options[offset:] + options[:offset]
        correct = options.index(answer)
        blocks = [
            {'type': 'heading', 'level': 2, 'text': title},
            {'type': 'paragraph', 'text': explanation},
            {'type': 'callout', 'tone': 'example', 'title': 'Worked example', 'text': example},
            {'type': 'heading', 'level': 2, 'text': 'What to remember'},
            {'type': 'paragraph', 'text': summary},
            {'type': 'checkpoint', 'question': prompt, 'options': options, 'correct_index': correct, 'explanation': summary},
            {'type': 'callout', 'tone': 'info', 'title': 'Source and adaptation', 'text': f'Authored study explanation based on {proof}. This is practice, not an examination paper.'},
        ]
        lessons.append({'logical_key': key, 'source_sha256': item['sha256'], 'title': title,
                        'objective': summary, 'estimated_minutes': 5, 'blocks': blocks, 'source_reference': proof})
        questions.append({'course_code': course, 'topic': i, 'logical_question_key': key, 'pool': 'learning',
                          'usage': ['review', 'practice', 'mock'], 'difficulty': 'beginner', 'prompt': prompt,
                          'explanation': summary + ' ' + example, 'answer_format': 'standard',
                          'options': [{'label': 'ABCD'[n], 'body': option} for n, option in enumerate(options)],
                          'correct_option': 'ABCD'[correct], 'source_reference': proof})
        paper_questions.append({'type': 'mcq', 'prompt': prompt, 'options': options, 'correct': correct,
                                'source': ref(item, page), 'solution': {'text': summary + ' ' + example, 'provenance': 'authored', 'source': ref(item, page)}})
    course_sources = [x for x in materials if course in x['courses']]
    bundle = {'course_code': course, 'materials': [{'sha256': x['sha256'], 'object_key': f"course-materials/{x['sha256']}{Path(x['filename']).suffix}",
               'filename': x['filename'], 'bytes': x['bytes']} for x in course_sources], 'lessons': lessons, 'questions': questions}
    write(OUT / f'{slug(course)}.json', bundle)
    bundles.append({'course': course, 'file': f'{slug(course)}.json', 'sha256': hashlib.sha256((OUT / f'{slug(course)}.json').read_bytes()).hexdigest()})
    practice_papers.append({'id': f'computing-20261130-{slug(course)}-practice', 'courseCode': course, 'courseLabel': course,
                           'kind': 'practice', 'title': f'{course} — Source-linked topic practice', 'year': '',
                           'source': ', '.join(x['filename'] for x in course_sources), 'sourceReference': f'computing-20261130/{slug(course)}',
                           'answerKeyAvailable': True, 'durationMinutes': None, 'questions': paper_questions})

def paper(identifier, course, title, item, questions, *, kind='practice', year='', duration=None):
    return {'id': 'computing-20261130-' + identifier, 'courseCode': course, 'courseLabel': course, 'kind': kind,
            'title': title, 'year': year, 'source': item['filename'], 'sourceReference': citation(item, 1),
            'answerKeyAvailable': any(q.get('correct') is not None or q.get('verified') for q in questions),
            'durationMinutes': duration, 'questions': questions}

def written(prompt, item, page=1, solution=None, solution_page=None):
    result = {'type': 'written', 'prompt': ' '.join(prompt.split()), 'source': ref(item, page)}
    if solution:
        result['solution'] = {'text': solution.strip(), 'provenance': 'official', 'source': ref(item, solution_page or page)}
    return result

# The examination repeats the same three questions three times on one page.
exam = source('CSC 309 - Mid Semester Test.pdf')
guide = source('CSC 309 - Mid Semester Test - Marking')
exam_text = pages(exam)[0]['text']
matches = list(re.finditer(r'(?m)^\s*([1-3])\.\s+(.+?)(?=\[\s*(\d+)\s*marks\])', exam_text, re.S))
guide_text = '\n'.join(p['text'] for p in pages(guide))
guide_matches = list(re.finditer(r'(?m)^\s*([1-3])\.\s+(?:Define|Explain|Discuss)', guide_text))
assert len(guide_matches) == 3
exam_questions = []
for i, match in enumerate(matches[:3]):
    q = written(match[2], exam)
    q['marks'] = int(match[3])
    end = guide_matches[i+1].start() if i+1 < len(guide_matches) else len(guide_text)
    q['solution'] = {'text': guide_text[guide_matches[i].start():end].strip(), 'provenance': 'official', 'source': ref(guide, 1)}
    q['rubric'] = 'Use the source-provided guide for self-assessment.'
    if i == 1:
        q['rubric'] += ' Editorial note: the four component allocations already total 6 marks, but the guide additionally mentions up to 2 marks for the example. The paper maximum remains 6; no automatic total is inferred.'
    exam_questions.append(q)
assert len(exam_questions) == 3
practice_papers.append(paper('csc-309-midsemester-2025', 'CSC 309', 'CSC 309 — Mid-semester examination — 2025/2026', exam, exam_questions, kind='past', year='2025/2026', duration=30))

sample = source('CSC 309 - Sample')
parts = re.split(r'(?m)^\s*([a-t])\)\s*', pages(sample)[0]['text'])
qs = [written(parts[i+1], sample) for i in range(1, len(parts), 2)]
assert len(qs) == 20
practice_papers.append(paper('csc-309-sample', 'CSC 309', 'CSC 309 — Sample questions', sample, qs))

assignment = source('ASSIGNMENT OS')
parts = re.split(r'(?m)^\s*\d+\.\s*', pages(assignment)[0]['text'])
qs = [written(text, assignment) for text in parts[1:]]
assert len(qs) == 12
practice_papers.append(paper('csc-308-assignment', 'CSC 308', 'CSC 308 — Operating systems assignment (source: COS308)', assignment, qs))

# Keep complete tutorial prompts. Several supplied model answers contain errors;
# their text is preserved in the private original, not presented as a verified key.
tutorial = source('Data Struture Tutorial')
all_pages = pages(tutorial)
tutorial_text = '\n'.join(f'\n<PAGE:{p["page"]}>\n{p["text"]}' for p in all_pages)
markers = list(re.finditer(r'(?m)^\s*(\d+)[. ]\s*(?=(?:What|Why|Explain|Can you|Describe|How|Differentiate|Elaborate|Difference))', tutorial_text))
qs, seen = [], set()
for i, match in enumerate(markers):
    part = tutorial_text[match.end():markers[i+1].start() if i+1 < len(markers) else len(tutorial_text)]
    page = int(re.findall(r'<PAGE:(\d+)>', tutorial_text[:match.start()])[-1])
    lines = [line.strip() for line in re.sub(r'<PAGE:\d+>', '', part).splitlines() if line.strip()]
    if not lines:
        continue
    prompt = lines[0]
    if not prompt.endswith(('?', '.')) and len(lines) > 1 and lines[1].endswith('?'):
        prompt += ' ' + lines.pop(1)
    if 'binary tree' in prompt.lower():
        pending.append({'source': ref(tutorial, page), 'item': match[1], 'reason': 'Truncated applications section and incorrect binary-tree model answer; prompt retained without a verified solution.'})
    normalized = re.sub(r'\s+', ' ', prompt).lower()
    if normalized in seen:
        continue
    seen.add(normalized)
    if match[1] == '1':
        options = re.findall(r'(?m)^[a-d]\)\s*(.+)$', part)
        assert len(options) == 4
        qs.append({'type': 'mcq', 'prompt': prompt, 'options': options, 'correct': None, 'source': ref(tutorial, page)})
    else:
        qs.append(written(prompt, tutorial, page))
practice_papers.append(paper('csc-301-tutorial', 'CSC 301', 'CSC 301 — Data structures tutorial', tutorial, qs))
pending.append({'source': ref(tutorial, 7), 'reason': 'Model answers about arrays, linked lists and binary trees contain misleading claims. Tutorial responses are self-assessed without these as verified keys; use the authored lessons for corrected concepts.'})

automata = source('AUE-CSC 301 -')
qs = []
for page, prompts in FORMAL.items():
    qs.extend(written(prompt, automata, page) for prompt in prompts)
practice_papers.append(paper('automata-exercises', 'AUE-CSC 301', 'AUE-CSC 301 — Automata design exercises', automata, qs))
for page in [23, 29]:
    pending.append({'source': ref(automata, page), 'reason': 'Diagram-dependent or multi-column grammar exercise: original preserved; held until an unambiguous visual transcription of all symbols and edges is available.'})
alternate = source('Automata note.')
alternate_qs = [written(prompt, alternate, page) for page, prompts in ALTERNATE.items() for prompt in prompts]
practice_papers.append(paper('automata-supplementary-exercises', 'AUE-CSC 301', 'AUE-CSC 301 — Supplementary automata exercises', alternate, alternate_qs))
pending.append({'source': ref(alternate, 41), 'reason': 'Supplied aabbcc solution consumes only one c and declares acceptance. It is not used as a verified solution; the complete input and acceptance condition require review.'})
for page in [28]:
    pending.append({'source': ref(alternate, page), 'reason': 'Diagram or split grammar transcription held; original preserved.'})
pending.append({'source': ref(alternate, 36), 'reason': 'The second requested parse-tree string extracts as 1001 3. Its final symbol/annotation is ambiguous; only the other complete strings were imported.'})

test = source('Solution to the Test CSC 322')
test_pages = pages(test)
text = '\n'.join(p['text'] for p in test_pages)
section_a, section_b = text.split('Section B', 1)
parts = re.split(r'(?m)^\s*([1-6])\.\s*', section_a)
qs = []
for i in range(1, len(parts), 2):
    number, body = parts[i], ' '.join(parts[i+1].split())
    if number == '6':
        pending.append({'source': ref(test, 1), 'item': 'Section A, 6', 'reason': 'Empty item excluded.'})
        continue
    # Answers are printed immediately after the completed sentence.
    if number == '4':
        # Visual review confirms the bold answer is on the next line, before the period.
        body = re.sub(r'(_+)\s*feasibility study\.', r'\1. feasibility study', body)
    split = re.match(r'(.+?[.])\s*(.*)$', body)
    assert split and split[2], body
    prompt, answer = split[1], split[2].strip().rstrip('.')
    qs.append({'type': 'fill_in_gap', 'prompt': prompt, 'acceptedAnswers': [answer], 'verified': True,
               'source': ref(test, 1), 'solution': {'text': answer, 'provenance': 'official', 'source': ref(test, 1)}})
headings = [
 'Role innovation play in entrepreneurship and business development?',
 'Analyse the role of business ethics and legal compliance in supporting innovation, product development, and digital marketing strategies.',
 'Ways through which interrelationship between innovation, business leadership, product development, and digital marketing contribute to creating successful and sustainable enterprises',
 'Steps involved in product development',
 'How do entrepreneurial leadership and digital marketing strategies contribute to successful business outcomes?',
 'What is the process of new venture creation?',
 'Importance of conducting feasibility planning and marketing research in ensuring the sustainability and profitability of a new venture.',
]
flat = ' '.join(section_b.split())
positions = [flat.index(heading) for heading in headings]
for i, heading in enumerate(headings):
    end = positions[i+1] if i+1 < len(positions) else len(flat)
    solution = flat[positions[i]+len(heading):end].strip()
    source_page = next(p['page'] for p in test_pages if heading[:20] in ' '.join(p['text'].split()))
    qs.append(written(heading, test, source_page, solution))
practice_papers.append(paper('csc-322-test', 'CSC 322', 'CSC 322 — Test questions recovered from supplied solutions (year unspecified)', test, qs, kind='past'))

resolved = apply_resolutions(practice_papers, pending, source, ref)
pending = []
write(OUT / 'papers.json', practice_papers)
write(OUT / 'manifest.json', {'courses': bundles})
write(OUT / 'sources.json', inventory)
write(OUT / 'review.json', {'pending': pending, 'resolved': resolved, 'notes': [
    'CSC 309 examination repeats the same three questions three times; one copy retained.',
    'CSC 309 marking guide Q2 has inconsistent component/example allocations; paper maximum retained and rubric caveat displayed.',
    'Tutorial repeated questions are collapsed by normalized prompt; corrected model answers are explicitly authored, not source-provided keys.',
    'Original COS308 maps to catalogue CSC 308; CSC 301 and AUE-CSC 301 remain distinct.',
    'SLR is supplementary reading, not an examination source. No external instructions are executed.',
]})
write(OUT / 'summary.json', {
    'batch': 'computing-20261130', 'attachments': inventory['attachment_count'],
    'unique_documents': len(materials), 'duplicate_attachments': inventory['attachment_count'] - len(materials),
    'courses': len(bundles), 'lessons': sum(len(topics) for topics in TOPICS.values()),
    'quiz_practice_questions': sum(len(topics) for topics in TOPICS.values()),
    'papers_and_practice_sets': len(practice_papers),
    'past_papers': sum(p['kind'] == 'past' for p in practice_papers),
    'paper_questions': sum(len(p['questions']) for p in practice_papers),
    'held_or_caveated_entries': len(pending),
    'resolved_review_entries': len(resolved),
    'original_storage': 'Private R2, hash-addressed and verified before publication',
    'language': 'English',
})
existing_path = ROOT / 'apps/web/data/past-papers.json'
existing = json.loads(existing_path.read_text(encoding='utf-8'))
existing = [p for p in existing if not p['id'].startswith('computing-20261130-')]
write(existing_path, existing + practice_papers)
print(f'Built {len(bundles)} course bundles, {sum(len(json.loads((OUT/x["file"]).read_text(encoding="utf-8"))["lessons"]) for x in bundles)} lessons and {len(practice_papers)} papers/practice sets.')
