# Changelog — RentRight GH

## [0.1.0] — 2026-11-02
### Added
- Initialized `@ghana-apps/rentright-gh` mobile-first PWA (`AGENTS.md`, 8 `docs/*.md` specifications, Vite + React 19 + TypeScript).
- Implemented deterministic `rentCoverageEngine.ts` computing rent coverage end dates, next due dates, pro-rata days, and arrears from dated integer-pesewa payment records.
- Built 13-route rental management UI with explicit non-legal-advice banners, counterparty payment verification, maintenance status workflow, rent expiry reminders, civic guides, and demo role switcher.
- Authored strict tri-party `firestore.rules` blocking unrelated users AND platform admins from reading private tenancies, payments, maintenance requests, and reminders.
- Verified unit tests, live Firebase Firestore Emulator security rules tests, and production PWA build.
