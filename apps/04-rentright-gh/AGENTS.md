# AGENTS.md — Permanent Engineering & Product Rules for RentRight GH

## 1. Ghana Context
- **Currency & Locale**: Ghana Cedis (`GHS`) and pesewas (`1 GHS = 100 pesewas`), timezone `Africa/Accra` (GMT+0).
- **Authentic Data**: Use realistic Ghanaian tenant/landlord names (e.g., Ekow Mensah, Akosua Boateng, Alhaji Sulemana Issah, Efua Koomson), cities and neighbourhoods (East Legon Adjiringanor, Tema Community 11, Kumasi Ahodwo, Dansoman Exhibition, Takoradi Anaji), and landmark directions. Zero lorem ipsum.
- **Device & Bandwidth Target**: Mobile-first PWA designed for mid-range Android devices (`360px`–`430px` viewport) on intermittent 3G/4G connections, scaling cleanly to desktop.

## 2. Money & Deterministic Calculations
- **Integer Pesewas Only**: Store every monetary amount (`monthlyAskPesewas`, `agreedMonthlyRentPesewas`, `amountPesewas`, `estimatedCostPesewas`) as integer pesewas. Format as `GHS X,XXX.XX` strictly at the UI display boundary via `formatGHS`.
- **Deterministic Rent Coverage**: Compute rent coverage end dates, covered months, pro-rata remainder days, and arrears strictly from dated payment records in deterministic, unit-tested TypeScript (`src/domain/rentCoverageEngine.ts`) — never trust stored coverage totals and never use AI for date or money math.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid mapping APIs.
- **No Secrets in Repo**: Keep `.env.example` only; never commit API keys or credentials.
- **Least Privilege**: Validate inputs on both the client and `firestore.rules`. Users cannot self-assign `moderator` or `admin` roles.
- **Low Read/Write Footprint**: Paginate/bound queries (`limit(50)`), avoid unbounded collection listeners, and avoid Firebase Storage (maintenance issues accept optional controlled reference URLs only).

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect minimum personal data needed for tenancy record-keeping.
- Never expose private tenancy contracts, rent payment ledgers, or maintenance issues to unrelated users or platform moderators/admins.

## 5. RentRight GH Specific Product Rules (Mandatory)
1. **Informational Only — Not Legal Advice**: Everything shown in RentRight GH (including references to Ghana's Rent Act, 1963 (Act 220), Rent Control Department procedures, and optional agreement wording summaries) is strictly informational and **not legal advice**. Display clear non-legal-advice notices across tenancy, guide, and summary screens.
2. **Strict Tri-Party Tenancy Privacy**: Tenancy records (`tenancies`), payment ledgers (`rent_payments`), maintenance tickets (`maintenance_requests`), and rent reminders (`rent_reminders`) are visible **ONLY** to the `landlordUid`, `tenantUid`, and optional `managerUid` (property manager) explicitly named on that tenancy — enforced in both UI and `firestore.rules`. Even `admin` and `moderator` roles cannot read private tenancy or payment records.
3. **Compute Rent Coverage from Dated Payment Records**: Never trust a manually typed "rent expires on" field as the source of truth. Always compute rent coverage duration, `coverageEndDate`, remaining days, and credit/arrears deterministically from `tenancy.startDate`, `tenancy.agreedMonthlyRentPesewas`, and verified/recorded dated `rent_payments`.

## 6. Engineering Process
- Run unit tests, live Firebase Firestore Emulator security rules tests, and production PWA build before completing work.
- Update `docs/` and `CHANGELOG.md` honestly and commit clean, modular changes.
