# AGENTS.md — Permanent Engineering & Product Rules for EventContribute

## 1. EventContribute Specific Rules (Mandatory)
- **Separate Pledges & Received Contributions**: Keep `pledges` (promised commitments) and `contributions` (actual received money) in strictly separate Firestore collections and domain models. Never conflate promised amounts with cash/MoMo received.
- **Deterministic 4-Way Reconciliation**: Always deterministically reconcile:
  1. **Expected** (member expected levies + net pledges),
  2. **Received** (net `contributions` minus `CONTRIBUTION_REVERSAL`),
  3. **Outstanding** (remaining unfulfilled commitments across members & pledges), and
  4. **Remaining Balance** (`Received Net - Expenses Net`).
- **Respectful Ghanaian Wording**: Funerals (*nsawa* / celebration of life), church harvests, weddings, and family welfare appeals are sensitive occasions. Use dignified, polite wording across every screen, receipt acknowledgement, and reminder template — never harsh debt-collection language.

## 2. Ghana Context
- **Currency**: Ghana Cedi (`GHS`), stored exclusively as integer pesewas (`1 GHS = 100 pesewas`).
- **Timezone**: `Africa/Accra` (`GMT+0`) for all event dates, pledge due dates, and reconciliation timestamps.
- **Authentic Sample Data**: Realistic Ghanaian events (*Celebration of Life — Late Opanyin Kwame Boateng, Aburi-Akuapem*), family branches, church fellowships, and Ghana phone formats (`024...`, `054...`, `020...`). Zero lorem ipsum.
- **Mobile-First Performance**: Designed for `360px–430px` Android screens at outdoor funeral grounds and church halls, `>= 44px` touch targets, accessible labels, and zero horizontal overflow.

## 3. Money & Deterministic Calculations
- Store all monetary values as integer pesewas (`is int`). Format as `GHS` only at the UI boundary.
- All financial reconciliations are computed in `src/domain/eventReconciliation.ts` and unit tested — never AI.

## 4. Infrastructure & AI Discipline (Firebase Spark Free Plan Only)
- **Free Tier Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard on Spark. No Blaze billing, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **AI Policy**: Optional polite appreciation/reminder wording service (`src/services/eventWordingAiService.ts`) is **off by default** (`VITE_ENABLE_AI=false`) with a deterministic respectful Ghanaian fallback and labelled mock provider (no frontend API keys). AI never touches financial calculations.
- **Secrets & Privacy**: `.env.example` only; zero secrets in Git. Collect minimum personal data per **Ghana Data Protection Act, 2012 (Act 843)**.
