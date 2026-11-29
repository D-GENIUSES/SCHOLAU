# Cubbes student walkthrough and ScholAu implementation register

Evidence from the signed-in Galaxy A06 walkthrough. No personal identifiers or screenshots retained. “Viewed” means the screen rendered. “Form” means controls were inspected without confirming a write. Return paths are recorded only where observed.

| Entry and action | Evidence and return | ScholAu decision and acceptance |
|---|---|---|
| Create Account → Google chooser → profile → school details → courses | Observed during user signup. Inline validation, keyboard-visible primary action, course code/title/units. Ended on Study. | Redesign onboarding. Restore previous selections when stepping back and open matching courses on completion. |
| Study → edit courses → search and save | Search across codes, multi-selection and pinned save. Updated Study list and success message observed. | Reuse authorized enrollment picker. A new selection survives reopening. |
| Account → settings → semesters → archived term → add courses | Empty historical grade sheet. Closing picker returned to grade sheet, Back to semesters, settings, then account. Active term remained highlighted. | Build historical results view scoped to a term without switching enrollment. |
| Study → CGPA → current semester | Form showed offering rows, score and grade columns, units and calculation action. No result verified. | Build private forecasts with institutional grade scale. Verify weighted points and exclusion of ungraded courses. |
| Study → BIO 101 → outline/material → reader | Topic groups with individual checklist entries. Material list includes progress; reader has page indicator, bookmarks and assistant. | Reuse course offering and lesson hierarchy. Persist reader position by student and material version. |
| Course → notes → new → Back | Blank title/body editor with formatting. Returned to empty notebook. | Build private course notebook. Verify save, reopen and cross-account isolation. |
| Course → attendance | Empty active session and recent history, present/absent totals. | Build lecturer-owned classroom sessions. Verify pending, marked and corrected records. |
| Study → timetable → set timetable | Course chips, recurring weekdays, start/end and venue; invalid values and unsaved-change dialog observed. | Build private recurring entries. Reopen saved entry and show same event on Home. |
| Study → tasks / assessments | School, personal, other; assessment tabs ongoing and ended. Empty ended state. | Reuse authorized assessments; build task categories and date queries. |
| Study → contribute | Category, course, missing-code control, attachment and submit. Form only. | Defer public contributions pending moderation and access design. |
| Reader → AI menu → mind map | Quiz, audio, flashcards, mind map, summary/chat. Map generation and completed interactive map observed. | Version jobs by source material. Verify resume, failure and cross-user access. Remaining outputs unverified. |
| Home → Continue studying | Course chips, resume card with progress and tool shortcuts. Planner shortcuts for timetable, task and countdown. | Reuse progress. Verify same material and page reopen from Home. |
| Grow → discovery | Forum, mentorship, external partner program, books and opportunities entry points. Destinations pending. | Defer discovery until academic workspace release. |
| Account → settings | Semester, notifications, password and deletion listed. Other account links include support, privacy, referrals and About. | Preserve settings; exclude irreversible and security actions from walkthrough. |
| Play in ScholAu | Existing battle queue, invitations, history, rules and rankings. | Keep battle URLs. Verify course-scoped play and results; add solo Daily Five before Topic Sprint. |

## Mobile reference

On the 276 px wide mirror image the app surface spans approximately x=1–273; Study gutters are about 12 image pixels (4.4% of width). The tab strip spans about 53 image pixels above the system gesture area. Five equal tab centers are about 55 image pixels apart. The course selection sheet begins roughly one fifth of the app height below the status bar and pins Save below its scrollable list. Mirror pixels are not CSS pixels. Validate local styling against the same handset with long labels, large text and keyboard open.

## Outstanding verification

First welcome and recovery, full community, discovery destinations, account information pages, notifications, past questions, assignments, videos, calendar, countdowns, planner and note persistence, grade calculation, reader overflow/bookmarks and remaining AI outputs. Wallet, payment, irreversible actions and unauthorized submissions excluded. Audit still in progress.

Grow follow-up: Forum opened in an embedded screen with a separate Login button, populated recent posts, category search and post actions. Native Back returned to Grow. Mentorship switched to a dark loading surface; destination content unverified.

## Additional A06 verification

| Entry | Action and result | Return and ScholAu acceptance |
|---|---|---|
| Home → Countdown → Start here | Inspected empty list and editor. Fields include title, date, time, repeat and image. Repeat defaults to daily and offers none, weekly, monthly and yearly. Changed the unsaved draft to none. | Back returned to the empty list, then Study even though the shortcut began on Home. In ScholAu restore the initiating tab and leave the agenda unchanged on cancel. |
| Study → Calendar | Selected the next day in the month grid. The agenda changed its date and displayed an empty day. | Back returned to Study. Query the agenda by selected local date and include scheduled classes and due assignments. |
| Study → Assignments | Outstanding and Done opened with distinct empty states. | Back returned to Study. Show current and submitted work from the same authorized assignments used by Classes. |
| SEN 201 → Past Questions | Seven year-labeled or named practice items rendered. Opening the first yielded a black mirrored surface. Contents unverified. | Android Back restored the paper list; its back arrow restored the course. Keep paper metadata scoped to course and preserve the list on return. |
| SEN 201 → YouTube Videos | The course card reported zero items. Opening it yielded a black mirrored surface. | Playback and empty-state behavior unverified. Display a readable empty state in ScholAu. |
