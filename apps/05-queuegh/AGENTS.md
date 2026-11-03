# AGENTS.md — Permanent Engineering & Product Rules for QueueGH

## 1. Ghana Context
- **Currency & Timezone**: Ghana Cedis (`GHS`, stored as integer pesewas) and `Africa/Accra` (GMT+0).
- **Authentic Data**: Use realistic Ghanaian facilities (Korle Bu Teaching Hospital Polyclinic, Komfo Anokye OPD, Ridge Hospital, GCB Bank High Street Branch, Passport Application Centre Ridge, DVLA 37 Testing Station, NIA Regional Office Shiashie, ECG District Customer Service Dansoman) and Ghanaian names. Zero lorem ipsum.
- **Mobile & Bandwidth**: Mobile-first PWA (`360px`–`430px` Android + responsive desktop), `>= 44px` touch targets, minimal Firestore reads/writes.

## 2. Money & Deterministic Statistical Calculations
- **Integer Pesewas**: Any optional statutory/service fee notes (e.g. standard passport booklet fee reference) are stored as integer pesewas and formatted via `formatGHS`.
- **Transparent Statistical Weighting (Zero AI)**: Estimate waiting times and confidence levels strictly via deterministic, unit-tested statistical code (`src/domain/queueWeighting.ts`) — **never AI**.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid mapping APIs.
- **No Secrets**: `.env.example` only; never commit API keys or secrets.
- **Least Privilege**: Validate all writes in both UI and `firestore.rules`. Users cannot self-assign `institution_operator`, `moderator`, or `admin` roles.
- **Zero AI in MVP**: Per Prompt 6, do NOT build any Gemini or AI feature in the MVP. Record future anomaly-detection exploration in `docs/ROADMAP.md` only.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect minimal personal data; community queue reports expose only an anonymised display handle/first name and queue observation, never private email or UID lists.

## 5. QueueGH Specific Product Rules (Mandatory)
1. **Always Label Community Reports as Unofficial**: Every community wait estimate, status badge, and report card MUST explicitly state **"UNOFFICIAL COMMUNITY REPORT"** so users never mistake crowd observations for official hospital, bank, or government office announcements. Verified operator notices appear separately as **"OFFICIAL INSTITUTION UPDATE"**.
2. **Document Weighting Formula in `DECISIONS.md`**: Exponential recency decay + report volume confidence formula must be documented verbatim in `docs/DECISIONS.md` and unit-tested.
3. **Rate-Limit Per User Per Facility**: Enforce a 30-minute cooldown window per `(reporterUid, facilityId)` in both client logic and deterministic Firestore report IDs (`{uid}_{facilityId}_{bucket30m}`), preventing one user from flooding a facility's queue estimate.
