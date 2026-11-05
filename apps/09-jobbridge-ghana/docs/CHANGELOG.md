# Changelog — JobBridge Ghana

## [1.0.0] — 2026-11-03
### Added
- Initialised `@ghana-apps/jobbridge-ghana` mobile-first PWA on Firebase Spark architecture.
- Implemented all 12 MVP screens (`feed`, `search`, `details`, `candidate-profile`, `cv-profile`, `saved`, `applications`, `employer-dashboard`, `post-job`, `employer-verification`, `scam-report`, `admin`).
- Added deterministic `jobEngine.ts` (verified-only & expiry job filtering, integer-pesewa salary validation, grounded CV skill matcher & interview question generator) and `cvCoachService.ts` (`VITE_ENABLE_AI=false` by default).
- Authored `firestore.rules` enforcing private `cv_records`, verified-employer-only job publishing, human-reviewed `fraud_reports`, and tenant isolation, verified with live Firestore Emulator tests.
