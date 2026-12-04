# AGENTS.md — UtilityWatch GH Permanent Engineering Rules

## 1. Ghana Context
- Currency is GHS (the MVP handles no money; any future amount is stored as integer pesewas and shown with `formatGHS`).
- Time zone is `Africa/Accra` for every report timestamp, cluster window and history view.
- Sample data uses real Ghanaian places (Madina, Dansoman, Kasoa, Tema Community 25, Ahodwo Kumasi, Lamashegu Tamale) and real utility contexts (ECG, NEDCo, Ghana Water Limited, mobile networks). No lorem ipsum.
- Built for low bandwidth and mid-range Android phones (360–430 px), with touch targets of at least 44 px.

## 2. Money & Calculations
- All amounts, if ever added, are integer pesewas and are calculated by deterministic, unit-tested code — never by AI.
- Clustering, report counts, restored-service status and freshness are deterministic, unit-tested TypeScript.

## 3. Security & Spark Free Tier
- Git, Firebase Authentication (email/password, Google) and Cloud Firestore on the Spark plan only. No Blaze, Cloud Functions, Cloud Run, Storage, SMS/phone auth or paid map APIs.
- No secrets in the repository; `.env.example` only.
- Least privilege, validated in the UI and in `firestore.rules`. Never trust roles, statuses, counts or provider-confirmed labels sent by the browser.
- Keep reads and writes low: bounded queries (latest 200 reports in the last 24 hours), no listeners on large collections, deterministic report IDs to stop duplicates.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect only what is needed. Reports store a grid cell and area name, not a home address. Reporter identity is never shown publicly.

## 5. UtilityWatch GH Specific Rules (NON-NEGOTIABLE)
1. **Deterministic clustering with a documented radius and time window.** Reports are grouped by utility type and a fixed grid cell of 0.01° latitude × 0.01° longitude (about 1.1 km × 1.1 km in Ghana) within a 3-hour window. See `docs/DECISIONS.md` ADR-001.
2. **Community reports and provider-confirmed information must look clearly different.** Community items use an amber "Community report" style; verified provider updates use a solid blue "Provider-confirmed" style with a check icon. Unverified provider submissions are never shown as confirmed.
3. **No AI in the MVP.** The future idea is recorded in `docs/ROADMAP.md` only.

## 6. Process
- Run unit tests, emulator rules tests and the production build before finishing. Update docs and `CHANGELOG.md`, make small commits, report honestly.
