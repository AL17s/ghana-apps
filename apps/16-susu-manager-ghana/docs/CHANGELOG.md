# Changelog — SusuManager Ghana

## [1.0.0] — 2026-10-29
### Added
- **Prompt 1 (Foundation)**: React 19 + TypeScript + Vite PWA setup, `AGENTS.md` with strict non-custodial and append-only rules, and complete `docs/` suite.
- **Prompt 2 (MVP UI)**: All 11 core screens (`Create group`, `Group dashboard`, `Members`, `Contribution schedule`, `Record contribution`, `Missed contributions`, `Payout schedule`, `Member statement`, `Reports`, `Audit history`, `Settings`) plus `Login` and protected `Admin` route.
- **Prompt 3 (Firebase & Security)**: Modular Firebase Auth + Firestore service layer, offline Ghanaian susu seed data (*Makola Cloth Sellers Susu Association*), hardened `firestore.rules`, and live Emulator security test suite.
- **Prompt 4 (Core Group 1)**: Group creation, roster & role management, contribution period schedules, expected amounts, and duplicate-safe append-only contribution + payment logging.
- **Prompt 5 (Core Group 2)**: Grace-period-aware missed contributions, derived member arrears, rotating payout schedule & append-only payout logging, member statements, audit history, and pot reconciliation reports.
- **Prompt 6 (Admin & Moderation)**: Protected `/admin` support queue and platform audit log; zero AI built in MVP per specification (`ROADMAP.md` only).
- **Prompt 7 (Final Audit)**: Passed unit tests, live Firestore Emulator security rules tests, and production PWA build.
