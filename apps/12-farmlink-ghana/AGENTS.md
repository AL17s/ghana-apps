# AGENTS.md — FarmLink Ghana Permanent Engineering Rules

## 1. Ghana Context
- **Currency**: integer pesewas per ONE unit (`1 GHS = 100 pesewas`). Format with `formatGHS`, parse with `parseGHSToPesewas`. Quantities are whole units.
- **Timezone**: `Africa/Accra` (`GMT+0`). Harvest and observation dates are `YYYY-MM-DD`.
- **Sample data**: Ghanaian farms, regions (Bono East, Ashanti, Northern...), markets (Techiman, Kejetia, Tamale Central) and crops. No lorem ipsum.
- **Mobile**: `360px–430px` Android phones, touch targets `>= 44px`, poor connections.

## 2. Deterministic Logic
Listing status flow, stale detection, search filters, price-versus-market and trend summaries live in `src/domain/farmEngine.ts`, are unit tested, and **never** use AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark plan only**: Git, Firebase Auth (email/password), Firestore. No Blaze, Cloud Functions, Storage, SMS auth or paid APIs.
- **No secrets** in Git. `.env.example` only.
- Validate in the UI **and** `firestore.rules`. Never trust a role, verification status, listing status, price source or record owner sent from the browser.
- Every query is bounded with `limit`. Buyers and farmers read only their own enquiries.

## 4. Privacy (Ghana Data Protection Act, 2012, Act 843)
- No phone numbers or addresses are stored on farmer profiles. Contact goes through enquiries. A farmer may choose to type a number into a reply.
- Farm records are private to the farmer. Staff cannot read them, by rule.

## 5. FarmLink Product Rules (NON-NEGOTIABLE)
1. **Market prices always show their source and date.** A price record cannot be created without an active source and an `observedOn` date. Never estimate or invent a price.
2. **No comparison without evidence.** Price-versus-market needs at least 2 recent records for the same crop and unit. Records older than 30 days are ignored; a newest record older than 14 days is labelled outdated.
3. **No payments, no escrow, no guarantees.** The app never holds money and never promises a sale or a buyer. Say so on screen.
4. **Enquiries go through the platform.** Only on an active listing from a farmer who is not suspended.
5. **Stale listings are visible as stale** (14 days without an update) and staff can expire them.
6. **Sold is final.** A sold listing cannot be reopened, edited or hidden.
7. **AI is off.** The trend summary uses stored prices only and says so when data is too thin.

## 6. Engineering Process
Run unit tests, the emulator rules tests (`npm run test:rules:12`) and the production build before finishing. Update docs and the changelog. Report honestly what was and was not run.
