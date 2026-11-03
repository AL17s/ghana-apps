# Changelog — FixMyArea Ghana

## [0.1.0] — 2026-11-03
### Added
- Initialized `@ghana-apps/fixmyarea-ghana` mobile-first PWA (`AGENTS.md`, 8 `docs/*.md` files).
- Implemented `civicWorkflow.ts` (official status transition rules, derived support counts, `https://` photo link validation, approximate location sanitization) and `issueClassifierService.ts` (`VITE_ENABLE_AI=false`).
- Built all 12 MVP screens hiding reporter identity on public pages and enforcing municipal/moderator status gates.
- Authored `firestore.rules` blocking resident status edits, privilege escalation, and non-HTTPS photo links.
