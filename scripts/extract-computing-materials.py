"""Inventory only this attachment batch; preserve page/slide evidence and duplicates."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET
import zipfile
import pymupdf

SOURCES = {
    'Week1 Introduction to Digital Forensics': ['CYB 305'],
    'ASSIGNMENT OS': ['CSC 308'],
    'AUE-CSC 301 - FORMAL THEORY OF COMPUTATION AND AUTOMATA': ['AUE-CSC 301'],
    'Automata note. ': ['AUE-CSC 301'],
    **{f'CSC 309 – ARTIFICIAL INTELLIGENCE - LECTURE {i}': ['CSC 309'] for i in range(1, 4)},
    'CSC 309 - Mid Semester Test': ['CSC 309'],
    'CSC 309 - Mid Semester Test - Marking Guide': ['CSC 309'],
    'CSC 309 - Sample Questions': ['CSC 309'],
    'DATA STRUCTURE AU LECTURE NOTE': ['CSC 301'],
    'Data Struture Tutorial Questions and Model Anwsers-1': ['CSC 301'],
    'dbms class one': ['DTS 304'],
    'Digital Investigations and Forensic Analysis Slide': ['CYB 305'],
    'Digital_Evidence_and_Challenges': ['CYB 305'],
    'E-COMMERCE CLASS ONE': ['AUE-CSC 303'],
    'ICT 305 MATERIAL-1-Converted': ['ICT 305'],
    'ICT 305 MATERIAL-3': ['ICT 305'],
    'Notes on Digital Forensics': ['CYB 305'],
    'Object-Oriented System Analysis': ['AUE-CSC 202', 'INS 204'],
    'OPERATING SYSTEMMM': ['CSC 308'],
    'Process Description Tools': ['AUE-CSC 202', 'INS 204'],
    'SLR of Digital Forensics and Investigative Methods': ['CYB 305'],
    'Solution to the Test CSC 322': ['CSC 322'],
}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=Path('.content-sync/computing-20261130'))
    args = parser.parse_args()
    (args.out / 'originals').mkdir(parents=True, exist_ok=True)
    (args.out / 'extracted').mkdir(exist_ok=True)
    inventory = {}
    for path in sorted(args.source.iterdir()):
        if path.suffix.lower() not in ('.pdf', '.pptx'):
            continue
        stem = re.sub(r'\(\d+\)$', '', path.stem)
        if stem not in SOURCES:
            continue
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        if sha in inventory:
            inventory[sha]['aliases'].append(path.name)
            continue
        if path.suffix.lower() == '.pdf':
            with pymupdf.open(path) as document:
                pages = [{'page': i + 1, 'text': page.get_text(sort=True),
                          'image_count': len(page.get_images()), 'drawing_count': len(page.get_drawings())}
                         for i, page in enumerate(document)]
        else:
            with zipfile.ZipFile(path) as archive:
                names = sorted((n for n in archive.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)),
                               key=lambda n: int(re.search(r'slide(\d+)', n)[1]))
                ns = {'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
                pages = [{'page': i + 1, 'text': '\n'.join(''.join(p.itertext()) for p in ET.fromstring(archive.read(name)).findall('.//a:p', ns))}
                         for i, name in enumerate(names)]
        original = f'originals/{sha}{path.suffix.lower()}'
        shutil.copyfile(path, args.out / original)
        inventory[sha] = {'sha256': sha, 'filename': stem + path.suffix.lower(), 'aliases': [path.name],
                          'courses': SOURCES[stem], 'bytes': path.stat().st_size, 'original': original,
                          'pages': len(pages), 'text_characters': sum(len(p['text']) for p in pages)}
        (args.out / 'extracted' / f'{sha}.json').write_text(json.dumps(pages, ensure_ascii=False, indent=2), encoding='utf-8')
    result = {'attachment_count': sum(len(x['aliases']) for x in inventory.values()), 'materials': list(inventory.values())}
    (args.out / 'inventory.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f"Extracted {result['attachment_count']} attachments as {len(inventory)} unique documents.")

if __name__ == '__main__':
    main()
