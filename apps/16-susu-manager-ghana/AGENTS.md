# AGENTS.md — Permanent Engineering & Product Rules for SusuManager Ghana

## 1. SusuManager Ghana Specific Rules (Mandatory)
- **Record Keeping Only (Non-Custodial)**: SusuManager Ghana is strictly a ledger and record-keeping tool. The app **never holds, moves, collects, guarantees, or promises money**, and wording across every screen, button, receipt log, and statement must make that explicit (e.g., *"Record Contribution Received Offline"*, *"Non-Custodial Ledger — Group Treasurer Holds Funds Externally"*).
- **Append-Only Contributions & Payouts**: `contributions`, `payments`, and `payouts` are immutable append-only ledgers (`allow update, delete: if false` in Firestore rules). Mistakes are corrected strictly via linked reversing entries (`CONTRIBUTION_REVERSAL` or `PAYOUT_REVERSAL`) carrying `reversesEntryId` and a mandatory `reversalReason`.

## 2. Ghana Context
- **Currency**: Ghana Cedi (`GHS`), stored exclusively as integer pesewas (`1 GHS = 100 pesewas`).
- **Timezone**: `Africa/Accra` (`GMT+0`) for all contribution dates, grace period calculations, and rotation schedules.
- **Authentic Sample Data**: Realistic Ghanaian susu groups (*Makola Cloth Sellers Susu Association*, *Adenta Teachers Welfare & Rotating Susu*), Ghanaian names, phone formats (`024...`, `054...`, `020...`), and zero lorem ipsum.
- **Mobile-First Performance**: Built for `360px–430px` Android screens on intermittent mobile data, `>= 44px` touch targets, accessible labels, visible keyboard focus, and zero horizontal overflow.

## 3. Money & Deterministic Calculations
- Store every monetary amount as integer pesewas (`is int`). Format as `GHS` only at the UI boundary.
- All expected totals, member contribution balances, arrears/missed schedules, pot reconciliations, and payout summaries are computed by deterministic, unit-tested TypeScript functions in `src/domain/susuLedger.ts` — never AI.

## 4. Infrastructure & AI Discipline (Firebase Spark Free Plan Only)
- **Free Tier Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard on Spark. No Blaze billing, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **AI Policy**: **No AI feature is built in the MVP** (`PROMPT 6` explicit directive). Future ideas are documented in `docs/ROADMAP.md` only.
- **Secrets & Privacy**: `.env.example` only; zero secrets in Git. Collect minimum personal data per **Ghana Data Protection Act, 2012 (Act 843)**.

## 5. Security & Process
- Enforce RBAC (`owner`, `treasurer`, `member` viewer, and isolated platform `admin`) in both UI and `firestore.rules`.
- Run unit tests, live Firestore Emulator rules tests, and PWA build before committing.
