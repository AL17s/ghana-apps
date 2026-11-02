# Changelog — EventContribute

## [1.0.0] — 2026-11-02
### Added
- **Prompt 1 (Foundation)**: React 19 + TypeScript + Vite PWA setup, `AGENTS.md` enforcing separate pledges vs contributions and respectful wording, and full `docs/` suite.
- **Prompt 2 (MVP UI)**: All 11 core screens (`Create event`, `Event dashboard`, `Members`, `Pledges`, `Contributions`, `Payments`, `Outstanding contributions`, `Expenses`, `Announcements`, `Reports`, `Settings`) plus `Login` and protected `Admin` route.
- **Prompt 3 (Firebase & Security)**: Modular Firebase Auth + Firestore service layer, dignified Ghanaian seed dataset (*Celebration of Life — Late Opanyin Kwame Boateng, Aburi-Akuapem*), hardened `firestore.rules`, and live Emulator security test suite.
- **Prompt 4 (Core Group 1)**: Event creation, family/church member roster, expected levies, separate append-only pledges and received contributions, and payment reference history.
- **Prompt 5 (Core Group 2)**: Outstanding commitment tracker, append-only event expenses, live remaining balance reconciliation, announcements, published reports, and audit history.
- **Prompt 6 (Admin & Optional AI)**: Protected `/admin` support moderation and `eventWordingAiService` (off by default, deterministic respectful Ghanaian wording fallback).
- **Prompt 7 (Final Audit)**: Passed unit tests, live Firestore Emulator security rules tests, and production PWA build.
