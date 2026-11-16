# AGENTS.md — ArtisanGH Permanent Engineering Rules

## 1. Ghana Context
- **Currency**: Store every price as integer pesewas (`1 GHS = 100 pesewas`). Format as `GHS` only for display with `formatGHS`. Parse input with `parseGHSToPesewas`.
- **Timezone**: `Africa/Accra` (`GMT+0`) for every timestamp.
- **Sample data**: Ghanaian names, areas (Madina, Adenta, Kasoa, Osu, Kaneshie, Tema) and trades. No lorem ipsum.
- **Mobile**: built for `360px–430px` Android phones, touch targets `>= 44px`, works on poor connections.

## 2. Money & Deterministic Logic
- Quote amounts and agreed prices are integer pesewas. Comparison percentages use integer maths (`jobEngine.compareQuotes`).
- Status flow, rating averages, search ranking and the safety check live in `src/domain/jobEngine.ts`, are unit tested, and **never** use AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark plan only**: Git, Firebase Auth (email/password) and Firestore. No Blaze, Cloud Functions, Cloud Run, Storage, SMS auth or paid APIs.
- **No secrets** in Git. `.env.example` only.
- **Least privilege**: validate in the UI and in `firestore.rules`. Never trust a role, verification status, price or job status sent from the browser.
- **Free-tier discipline**: every query is bounded with `limit`; customers and professionals read only their own quotes and jobs.

## 4. Privacy (Ghana Data Protection Act, 2012, Act 843)
- Collect the minimum. Never store ID numbers: verification records hold only an ID *type* and a short note. Documents are checked off-platform.
- Professionals' phone numbers are public by design (that is how customers reach them). Customers' details are never public.

## 5. ArtisanGH Product Rules (NON-NEGOTIABLE)
1. **Reviews only after a confirmed job.** A review can be created only by the customer, only when the booking is `confirmed`, once (review id = booking id). Enforced in `firestore.rules` and `canReview`.
2. **Clear verification status everywhere.** Never imply a professional is checked unless `verificationStatus == 'verified'`. A professional can only move themselves `unverified -> pending`; staff set `verified` and `suspended`.
3. **No diagnosis of safety-critical problems.** The classifier only suggests a category. For gas, sparks, exposed wires, shock, cracked or sagging structures it refuses and tells the person to keep away and contact a licensed professional or the emergency services.
4. **No payments in version 1.** The app never holds or moves money. Say so on screen.
5. **Only the customer confirms completion.** Professionals can mark a job done; they can never confirm it.

## 6. Engineering Process
- Run unit tests, the emulator rules tests (`npm run test:rules:11`) and the production build before finishing.
- Update `docs/*.md` and `CHANGELOG.md`. Report honestly what was and was not run.
