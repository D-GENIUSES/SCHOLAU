# December past-question intake

Six owner-supplied PDFs are incorporated in `apps/web/data/past-papers.json`.
`manifest.json` records SHA-256 provenance, omissions, aliases, and canonical copies.
`papers.json` is the reviewed intake only. Source binaries are not committed.

## Rebuild

Install PyMuPDF and Pillow, then run from the repository root:

    python imports/past-questions-20261203/build.py --source-dir <folder-containing-the-six-PDFs>

The build replaces only this intake's IDs, preserves all other papers, and removes
unused generated images from this intake's own public asset directory. It is
idempotent. `mathematics.py` contains the visually reviewed mathematics transcription.

## Display and provenance

- Academic sessions are taken from the actual paper header, never upload dates,
  filename timestamps, collection copyright dates, or assumed current years.
- Legacy practical course codes map to the current practical course (CHM/BIO/PHY
  107 or PHY 108). English maps to GST 111; library to AUE-GST 101; introductory
  computing to COS 101. Source titles and page references remain visible.
- There are 31 added sets in 12 courses. Native questions support existing answer
  selection/written responses. Scanned response parts retain the original pages
  and all their questions, including tables and diagrams; each part has one answer
  field where students use the original question numbering. Parts are labelled
  as parts, not counted as individual questions. Full-size images are accessible.
- Matching native question stems appear once, with additional paper/session
  provenance retained. Duplicate scans, cover pages, repeated English/library
  photographs, repeated Physics exam copies and annotated duplicates are omitted.
  Mathematics Group C excludes questions already retained from Group A.
- Available original pages accompany native transcriptions for checking notation.
  Some printed questions contain typos, invalid choices, missing superscripts or
  cropped information. No answer key is invented. All imported answers are
  ungraded; handwritten ticks/workings are not treated as official keys.
- Incomplete papers are labelled as extracts. Uncaptured headers and years remain
  undated, including the mixed theory extract, which is routed by subject.

## Checks

Core tests verify sessions, source/image integrity, course mappings, repeated
native stems and unverified scoring. The existing browser harness also covers
full session headings, new native questions, source images, answer entry,
responsive layout and legacy papers.
