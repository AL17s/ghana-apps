# AGENTS.md — Permanent Engineering & Product Rules for MedFind Ghana

## 1. Ghana Context
- **Currency & Locale**: Ghana Cedis (`GHS`, stored strictly as integer pesewas) and `Africa/Accra` (GMT+0).
- **Authentic Data**: Use realistic Ghanaian participating pharmacies (Ernest Chemists Osu Ring Road, Kama Pharmacy Adum Kumasi, Top-Up Pharmacy Tema Community 9, Tobinco / Entrance Retail Dansoman, Vicdoris Pharmacy Takoradi Market Circle), FDA Ghana / Pharmacy Council verified medicine names, and realistic Ghanaian staff names. Zero lorem ipsum.
- **Mobile-First PWA**: Target Android viewports (`360px`–`430px`) on low-bandwidth connections, `>= 44px` touch targets, accessible labels, and responsive desktop layouts.

## 2. Money & Deterministic Freshness Calculations
- **Integer Pesewas Only**: Store indicative pack/unit prices as integer pesewas (`indicativePricePesewas`) alongside an explicit ISO/YYYY-MM-DD `priceRecordedDate`. Format as `GHS` only for display via `formatGHS`.
- **Deterministic Stock Freshness Engine**: Never use AI to determine stock status or price. Compute `'IN_STOCK'` vs `'UNCONFIRMED'` vs `'OUT_OF_STOCK'` strictly via unit-tested TypeScript (`src/domain/stockFreshness.ts`).

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Auth (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never activate Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **No Secrets**: `.env.example` only; never place Gemini or Firebase secrets in repository or frontend code.
- **Least Privilege**: Validate writes on both UI and `firestore.rules`. Users cannot self-assign `pharmacy_operator`, `moderator`, or `admin`.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect minimal personal data; `saved_medicines` and `alerts` are strictly private to the requesting user (`uid == request.auth.uid`) so sensitive health searches are never exposed to other users or pharmacies.

## 5. MedFind Ghana Specific Product Rules (Mandatory)
1. **Zero Medical Advice**: MedFind Ghana provides **NO medical advice, diagnosis, dosage recommendations, or treatment substitution advice**. Display a prominent medical safety notice advising users to consult a licensed doctor or registered Pharmacist (Pharmacy Council Ghana).
2. **Documented Freshness Window for `'in stock'`**: Show `'in stock'` (`IN_STOCK`) **ONLY** when a verified pharmacy's report `reportedInStock == true` AND its timestamp is within the documented **48-hour freshness window** (`FRESHNESS_WINDOW_HOURS = 48`). Any older `'in stock'` report MUST automatically degrade to `'unconfirmed'` (`UNCONFIRMED`).
3. **Dated Indicative Prices**: Every displayed price must be labelled **Indicative Price** and carry the exact date (`priceRecordedDate`) when the pharmacy recorded it.
4. **Spelling-Only Optional AI Interface**: Optional AI (`VITE_ENABLE_AI=false` by default) may ONLY match spelling variations/typos to already-verified medicine catalogue records — never prescribe, suggest alternatives, or alter dosage.
