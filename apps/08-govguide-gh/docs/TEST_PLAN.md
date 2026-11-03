# Test Plan — GovGuide GH

## 1. Deterministic Unit Tests (`tests/govGuideEngine.unit.test.ts`)
- Verifies statutory integer-pesewa fee formatting and total calculation, returning `'not yet verified'` whenever any selected tier has `isFeeVerified === false`.
- Verifies publication gate validator (`canPublishServiceGuide`) rejects unverified or missing-citation records.
- Verifies `groundedGuideAiService` answers strictly from approved verified records with `sourceCitation` + `lastVerifiedDate`, and **refuses to fabricate** information outside the approved knowledge base!

## 2. Live Firebase Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated/citizen read blocked on unpublished unverified drafts (`isPublished: false`).
- Self-privilege escalation to `content_reviewer` or `admin` blocked on `users/{uid}`.
- Editor/citizen blocked from publishing an unverified guide (`isPublished: true` with `verificationStatus: 'NOT_YET_VERIFIED'`), while `content_reviewer` succeeds on verified guides.
- Cross-user `saved_checklists` read/write blocked.

## 3. UI & PWA Build Verification
- Strict `tsc -b` + Vite PWA build (`dist/sw.js` + `dist/manifest.webmanifest`).
