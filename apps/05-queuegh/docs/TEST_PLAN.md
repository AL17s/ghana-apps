# Test Plan — QueueGH

## 1. Deterministic Statistical Unit Tests (`tests/queueWeighting.unit.test.ts`)
- Exponential 45-minute half-life recency decay calculation and weighted wait rounding.
- Confidence classification (`HIGH`, `MEDIUM`, `LOW`, `CONFLICTING` when 60-min spread >= 60 min, and `NO_RECENT_DATA` when all reports exceed 180 min).
- Per-user per-facility 30-minute cooldown bucket ID generation and remaining cooldown check.

## 2. Live Firebase Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated write blocked on `queue_reports` and unauthenticated read blocked on private `favourites`.
- Self-privilege escalation to `admin` or `institution_operator` blocked on `users/{uid}`.
- Duplicate/spam report in the same 30-minute cooldown bucket blocked, and report claiming `isUnofficialCommunityReport: false` blocked.
- Cross-user `favourites` read/write blocked; unauthorized user posting `official_updates` for Korle Bu / GCB blocked while verified operator succeeds.

## 3. UI & PWA Build Audit
- Strict `tsc -b` + Vite PWA production build (`dist/sw.js` + `dist/manifest.webmanifest`), zero AI imports, clear "UNOFFICIAL COMMUNITY REPORT" badges on all community estimates.
