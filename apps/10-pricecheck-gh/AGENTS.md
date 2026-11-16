# AGENTS.md — PriceCheck GH Permanent Engineering Rules

## 1. Ghana Context
- **Currency**: Store all unit and basket prices as integer pesewas (`1 GHS = 100 pesewas`) and format as `GHS` only for display via `formatGHS`.
- **Timezone**: `Africa/Accra` (`GMT+0`) across all observed price timestamps, freshness indicators, and date ranges.
- **Sample Data**: Authentic Ghanaian market and retail staples (e.g., 5kg Ghana Perfumed Rice, 1L Frytol Vegetable Oil, 50kg GHACEM Super Strong Cement, 1 Crate Large Eggs, 400g Peak Milk Tin) across Makola Market, Kaneshie, Kejetia Kumasi, Takoradi Market Circle, and Tamale Aboabo. Zero lorem ipsum.
- **Mobile & Bandwidth**: Designed for `360px–430px` mid-range Android devices with fast offline-tolerant views and `>= 44px` touch targets.

## 2. Money & Deterministic Calculations
- Store all prices as integer pesewas (`pricePesewas`).
- All summary statistics (median, arithmetic mean, lowest, highest, IQR/MAD outlier flagging, date range, shopping list basket median) use deterministic, unit-tested TypeScript (`priceStatsEngine.ts`) and **never** AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Do not enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **Zero Secrets**: Only `.env.example` in Git; never commit API keys or secrets.
- **Least Privilege**: Validate in both UI and `firestore.rules`. Never trust client-supplied aggregates, self-assigned privileged roles (`moderator`, `administrator`), or unverified merchant badges.
- **Free-Tier Discipline**: Paginate price queries, avoid wide real-time listeners, and compute variant summaries deterministically from bounded recent verified observations.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect minimal contributor data; personal shopping lists remain local/private to the user.

## 5. PriceCheck GH Specific Product Rules (NON-NEGOTIABLE)
1. **Outlier Rule Documented**: Document the deterministic outlier detection rule explicitly in `docs/DECISIONS.md` (`> 1.5x IQR` or `< 0.45x / > 1.85x` of median for small samples `n >= 3`).
2. **Transparent Statistical Context**: Show **median**, **sample size (`n`)**, and **observed date range** with every displayed price summary.
3. **Never Show Single Unexplained Price**: **Never** show a single unexplained price as "the price". Even when `n == 1`, explicitly label it `"Single submission (n=1, unconfirmed range)"` with the exact date, location, and source type (`merchant` vs `community`).

## 6. Engineering Process
- Run unit tests, live Firestore Emulator rules tests, and production PWA build before finishing.
- Update `docs/*.md` and `CHANGELOG.md` and report honestly.
