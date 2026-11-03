# AGENTS.md — Permanent Engineering & Product Rules for GovGuide GH

## 1. Ghana Context
- **Currency & Locale**: Ghana Cedis (`GHS`, stored strictly as integer pesewas) and `Africa/Accra` (GMT+0).
- **Authentic Data**: Reference real Ghanaian agencies (Passport Office — Ministry of Foreign Affairs, National Identification Authority — Ghana Card, DVLA, Office of the Registrar of Companies — ORC, National Health Insurance Authority — NHIA, Births and Deaths Registry, Ghana Revenue Authority) and regional offices across Accra, Kumasi, Tamale, Takoradi, and Ho. Zero lorem ipsum.
- **Mobile-First PWA**: `360px`–`430px` Android first, `>= 44px` touch targets, accessible labels, responsive desktop layout.

## 2. Money & Deterministic Calculations
- **Integer Pesewas**: Store verified statutory fees (`feePesewas`) as non-negative integer pesewas (`0` when officially free; `-1` / `isVerifiedFee: false` when unverified — displayed strictly as `'not yet verified'`, never `GHS 0.00`).
- **Deterministic Fee Totals**: Sum selected verified statutory tiers strictly in unit-tested TypeScript (`src/domain/govGuideEngine.ts`), flagging `'not yet verified'` if any selected component is unverified.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Auth (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **No Secrets**: `.env.example` only; never commit API keys.
- **Least Privilege**: Citizens cannot self-assign `content_reviewer`, `editor`, or `admin`.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Personal document readiness checklists (`saved_checklists`) are private to `uid == request.auth.uid`.

## 5. GovGuide GH Specific Product Rules (Mandatory)
1. **Publish Only Verified Content**: Public catalogue screens and `firestore.rules` enforce that any service marked `isPublished == true` MUST have `verificationStatus == 'VERIFIED'`, a non-empty `sourceCitation`, and a valid `lastVerifiedDate` (`YYYY-MM-DD`).
2. **Every Service Page Shows Its Source and Last Verified Date**: Display `sourceCitation`, `officialPortalUrl`, and `lastVerifiedDate` prominently at the top of every service detail view.
3. **Never Invent a Fee, Requirement, or Office — Show `'not yet verified'`**: Whenever a fee tier, office address, or requirement is unconfirmed, render the exact label `'not yet verified'`.
4. **Grounded Retrieval Assistant Refuses Outside Approved Knowledge Base**: The Q&A assistant (`VITE_ENABLE_AI=false` by default) answers strictly from published verified records and explicitly refuses to fabricate answers for unverified topics or questions outside the approved knowledge base.
