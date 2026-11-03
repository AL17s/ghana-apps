# Test Plan — FixMyArea Ghana

## 1. Deterministic Unit Tests (`tests/civicWorkflow.unit.test.ts`)
- Derived community support vote counts and duplicate-vote prevention per `(reportId, uid)`.
- Official status transition validation (`SUBMITTED` -> `UNDER_REVIEW` -> `ASSIGNED` -> `IN_PROGRESS` -> `RESOLVED` / `DUPLICATE`) and `https://` photo link validator.
- Deterministic keyword category classifier fallback (`VITE_ENABLE_AI=false`).

## 2. Live Firebase Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated write blocked on `reports` and unauthenticated read blocked on private `users/{uid}`.
- Self-privilege escalation to `municipal_officer` or `admin` blocked.
- Resident blocked from creating a report with `officialStatus: 'RESOLVED'` AND blocked from updating `officialStatus` or writing `status_updates`!
- Authorized `municipal_officer` succeeds in advancing `officialStatus` and appending `status_updates`.

## 3. UI & PWA Build Verification
- Strict `tsc -b` + Vite PWA build (`dist/sw.js` + `dist/manifest.webmanifest`).
