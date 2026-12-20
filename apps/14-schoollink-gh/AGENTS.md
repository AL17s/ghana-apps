# AGENTS.md — SchoolLink GH Permanent Engineering Rules

## 1. Ghana Context
- **Currency**: Store all school fee schedules and fee payment records as integer pesewas (`1 GHS = 100 pesewas`) and format as `GHS` only for display via `formatGHS`.
- **Timezone**: `Africa/Accra` (`GMT+0`) across attendance dates, payment receipt timestamps, assignments, and announcements.
- **Sample Data**: Authentic Ghanaian school contexts (e.g., Osu Presby JHS, Bantama Methodist Basic School, Term 1–3 GES calendar, JHS 1–3 / Basic 4–6, Core Mathematics, Integrated Science, Social Studies, Ghanaian Language Twi) and realistic Ghanaian names. Zero lorem ipsum.
- **Mobile & Bandwidth**: Built for `360px–430px` mid-range Android devices with bounded queries and `>= 44px` touch targets.

## 2. Money & Deterministic Calculations
- Store all fee amounts (`termFeePesewas`) and payment amounts (`amountPesewas`) as integer pesewas.
- Outstanding fee balances, attendance rates, and term result averages/grades come strictly from deterministic, unit-tested TypeScript (`schoolLedger.ts`) and **never** AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In) and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **Zero Secrets**: `.env.example` only in Git; never commit API keys or secrets.
- **Least Privilege**: Enforce tenancy, class membership, and parent-to-student links in `firestore.rules`. Never trust self-assigned privileged roles or client-stored fee balances.

## 4. SchoolLink GH Specific Product Rules (NON-NEGOTIABLE)
1. **Strict Child-Data Isolation (Act 843)**: Contains children's data — apply the strictest three-layer isolation:
   - **School isolation**: Users can only read/write documents belonging to their `schoolId` (`school_members`).
   - **Class isolation**: Teachers can manage attendance, assignments, and results ONLY for classes they are assigned to (`class_memberships` / `teacherUid`).
   - **Parent-to-student link**: Parents (`parent_student_links` keyed `{schoolId}_{parentUid}_{studentId}`) and students (`student.userUid == request.auth.uid`) can ONLY read their own / linked child's attendance, fees, payments, and results — never classmates' or other families' records.
2. **Ghana Data Protection Act, 2012 (Act 843)**: Collect only minimal child data needed for schooling (name, class, guardian link ID; no public child directories).
3. **No Fee Payment Processing in v1**: Record-keeping ONLY. Parents cannot process card/MoMo charges in-app; authorised school administrators record verified receipt/MoMo reference entries in the `payments` ledger.
4. **AI Restrictions**: `VITE_ENABLE_AI=false` by default. Gemini may draft announcements or summarise academic trends for a parent/teacher, but **must never alter marks or independently grade students**.

## 5. Process
- Run unit tests, live Firestore Emulator rules tests, and production PWA build before finishing.
- Update `docs/*.md` and `CHANGELOG.md` and report honestly.
