# Changelog — MedFind Ghana

## [0.1.0] — 2026-11-03
### Added
- Initialized `@ghana-apps/medfind-ghana` mobile-first PWA (`AGENTS.md`, 8 `docs/*.md` specifications).
- Implemented `stockFreshness.ts` (48-hour `'in stock'` -> `'unconfirmed'` rule) and safe `spellingMatchService.ts` (`VITE_ENABLE_AI=false`).
- Built all 11 MVP screens with prominent zero-medical-advice banners and dated indicative `GHS` prices.
- Authored `firestore.rules` enforcing `pharmacy_users` branch scoping, integer pesewas, dated prices, and strict health privacy on `saved_medicines` & `alerts`.
