# AGENTS.md — Permanent Engineering & Product Rules for FixMyArea Ghana

## 1. Ghana Context
- **Currency & Locale**: Ghana Cedis (`GHS`, stored strictly as integer pesewas for optional repair cost estimates) and `Africa/Accra` (GMT+0).
- **Authentic Data**: Use realistic Ghanaian Metropolitan, Municipal and District Assemblies (AMA Accra, KMA Kumasi, TMA Tema, LaNMMA Madina, STMA Sekondi-Takoradi), public agencies (Department of Urban Roads, ECG Public Lighting, Ghana Water Company Limited, NADMO), and realistic public road landmarks. Zero lorem ipsum.
- **Mobile-First PWA**: Optimised for `360px`–`430px` Android screens on intermittent mobile data, `>= 44px` touch targets, accessible labels, and responsive desktop views.

## 2. Money & Deterministic Calculations
- **Integer Pesewas**: Store any optional municipal repair budget estimate (`estimatedRepairCostPesewas`) as non-negative integer pesewas, formatted via `formatGHS`.
- **Derived Support Counts**: Derive community support/upvote totals deterministically from individual `support_votes` documents (`{reportId}_{uid}`) in unit-tested TypeScript (`src/domain/civicWorkflow.ts`), never trusting arbitrary client counters or AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid mapping APIs.
- **No Secrets**: `.env.example` only; never commit API keys or secrets.
- **Least Privilege**: Validate writes on both UI and `firestore.rules`. Users cannot self-assign `community_moderator`, `municipal_officer`, or `admin`.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect minimal personal data; `users/{uid}` PII is private to the owner and authorized moderators/admins.

## 5. FixMyArea Ghana Specific Product Rules (Mandatory)
1. **Use Photo Links Only (Storage Not Enabled)**: Never use Firebase Storage. Optional evidence photos are stored strictly as validated external `https://` reference URLs in `photo_links` / report records, with the future Storage upgrade path documented in `ROADMAP.md`.
2. **Public Pages Show Approximate Location, Not Reporter Identity**: Public report cards, details, and timelines display **only approximate area & public road landmark** (e.g., `"Approximate: Kaneshie First Light — main storm drain apron"`), never exposing the reporter's name, email, phone, or exact house address.
3. **Only Municipal and Moderator Roles May Change Official Status (Enforced in Firestore Rules)**: Residents may submit reports only in `'SUBMITTED'` status. Moving `officialStatus` to `'UNDER_REVIEW'`, `'ASSIGNED'`, `'IN_PROGRESS'`, `'RESOLVED'`, or `'DUPLICATE'` — and creating `status_updates` — is restricted in `firestore.rules` strictly to `community_moderator`, `municipal_officer`, and `admin` roles.
