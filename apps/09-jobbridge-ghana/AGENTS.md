# AGENTS.md — JobBridge Ghana Permanent Engineering Rules

## 1. Ghana Context
- **Currency & Salary Bands**: Store all salary min/max amounts as integer pesewas (`1 GHS = 100 pesewas`) and format as `GHS` only for display via `formatGHS`.
- **Timezone**: `Africa/Accra` (`GMT+0`) across all job expiry checks, application status timelines, and verification timestamps.
- **Sample Data**: Realistic Ghanaian organisations, cities, and landmarks (e.g., Tema Industrial Area, Ridge Accra, Adum Kumasi, Takoradi Harbour, Tamale Central) and authentic Ghanaian names. Zero lorem ipsum.
- **Mobile & Bandwidth**: Optimised for `360px–430px` mid-range Android phones with low-bandwidth paginated queries and `>= 44px` touch targets.

## 2. Money & Deterministic Calculations
- Store all salary figures as integer pesewas (`salaryMinPesewas`, `salaryMaxPesewas`).
- All calculations (salary formatting, job expiry filtering, deterministic CV-to-job skill matching, skill gap percentage) use deterministic, unit-tested TypeScript and **never** AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **Zero Secrets**: Only `.env.example` in Git; never commit API keys or credentials.
- **Least Privilege**: Validate on both UI and `firestore.rules`. Never trust self-assigned privileged roles (`moderator`, `administrator`), unverified employer flags, or fraudulent statuses sent from the browser.
- **Low Reads/Writes**: Paginate job feeds, avoid `onSnapshot` listeners on large collections, and prevent duplicate writes with deterministic IDs (`saved_jobs`, `applications`, `employer_users`).

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect the minimum personal data needed for career tracking and job applications.
- **Private CV Records**: `cv_records/{candidateUid}` is strictly private to the owning candidate (`request.auth.uid == candidateUid`). Neither employers nor administrators can browse a candidate's private raw CV text workspace unless the candidate explicitly submits a cover summary on a specific application.

## 5. JobBridge Ghana Specific Product Rules (NON-NEGOTIABLE)
1. **Verified Employers Only**: Employers **must** be verified (`verificationStatus == 'verified'`) before their jobs appear in the public job feed (`employerVerified == true && status == 'published'`). Unverified employers cannot publish live jobs.
2. **CV Text Privacy**: CV text (`cv_records`) is strictly private to the candidate (`candidateUid == request.auth.uid`).
3. **Human Scam Moderation Only**: Scam/fraud reports (`fraud_reports`) go to human review (`status: 'pending_review' -> 'under_investigation' | 'action_taken' | 'dismissed'`). The app **never** auto-labels an employer as fraudulent based on user report counts or AI heuristics.

## 6. Engineering Process
- Run unit tests, Firestore Emulator security rules tests, and production PWA build before finishing.
- Keep `docs/*.md` and `CHANGELOG.md` updated and report honestly.
