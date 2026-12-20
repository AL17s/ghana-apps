# Changelog — SchoolLink GH

## [1.0.0] — 2026-12-05
### Added
- Built `@ghana-apps/schoollink-gh` mobile-first PWA covering all 15 MVP screens (`school-setup`, `admin`, `teacher`, `parent`, `student`, `classes`, `students`, `attendance`, `fees`, `payments`, `results`, `assignments`, `announcements`, `timetable`, `settings`).
- Added deterministic `schoolLedger.ts` (derived integer-pesewa fee balances, attendance stats, GES grading, strict role-scoped filtering) and grounded `schoolSummaryAiService.ts` (`VITE_ENABLE_AI=false` by default; never alters marks).
- Authored `firestore.rules` enforcing school -> class -> parent-student isolation, verified via live Firestore Emulator tests.
