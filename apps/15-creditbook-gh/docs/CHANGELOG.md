# Changelog — CreditBook GH

## [1.0.0] — 2026-10-29
### Added
- **Prompt 1 (Foundation)**: Initialised React + TypeScript + Vite PWA foundation, `AGENTS.md`, and complete `docs/` suite (`PRODUCT_SPEC.md`, `MVP.md`, `DATA_MODEL.md`, `SECURITY.md`, `TEST_PLAN.md`, `ROADMAP.md`, `DECISIONS.md`, `CHANGELOG.md`).
- **Prompt 2 (MVP UI)**: Implemented mobile-first responsive screens (`Business Setup`, `Dashboard`, `Customers`, `Add Credit`, `Record Payment`, `Outstanding Debts`, `Overdue Debts`, `Customer History`, `Reminders`, `Reports`, `Settings`, `Admin Support`, `Login`) with `>=44px` touch targets and realistic Ghanaian trader sample data.
- **Prompt 3 (Firebase, Auth & Security)**: Connected modular Firebase Auth & Firestore with offline persistence, `.env.example`, strict tenant-isolated & append-only `firestore.rules`, and automated Firebase Emulator rules tests.
- **Prompt 4 (Core Group 1)**: Implemented customer directory, append-only credit transactions with due dates, partial/full payments, reversing entries, and duplicate-submission protection.
- **Prompt 5 (Core Group 2)**: Implemented derived balances, overdue status & grace-day calculations, polite reminder composer/logger, daily/monthly reports, and debtor ageing summaries.
- **Prompt 6 (Admin & Optional AI)**: Added protected platform support & audit console plus disabled-by-default reminder wording AI interface with deterministic fallback.
- **Prompt 7 (Final Audit & Release Readiness)**: Verified unit tests, live Firestore Emulator rules suite, accessibility, Spark quota estimates, and clean PWA production build.
