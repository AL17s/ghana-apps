# AGENTS.md — Permanent Engineering & Product Rules (CreditBook GH)

These rules govern every change made to **CreditBook GH** across all prompts and releases.

## 1. Ghana Context
- **Currency & Locale**: Display all monetary values in Ghana Cedis (`GHS`), formatted cleanly (e.g., `GHS 125.50`).
- **Timezone**: Use `Africa/Accra` (`GMT`, UTC+0 year-round) for all business dates, due dates, daily summaries, and timestamps.
- **Authentic Data**: Use realistic Ghanaian people, businesses, markets, towns, and phone formats (`024`, `054`, `055`, `020`, `050`, `027`) — e.g., Makola, Kaneshie, Madina, Kumasi Central, Adum, Takoradi Market Circle, Tamale Central. **Never use lorem ipsum.**
- **Device & Network Reality**: Design mobile-first (`360px`–`430px` mid-range Android viewports) with responsive tablet/desktop layouts, minimal bundle weight, offline cache resilience, and zero horizontal overflow.

## 2. Money & Deterministic Calculations
- **Integer Pesewas Only**: Store **all** monetary amounts as integer pesewas (`1 GHS = 100 pesewas`). Format as `GHS` strictly for UI display.
- **No Float Drift**: Parse user input into integer pesewas via string digit parsing, never IEEE-754 floating-point multiplication.
- **Deterministic Code Only**: Every balance, total, overdue calculation, and report figure must be computed by deterministic, unit-tested TypeScript functions — **never by AI**.

## 3. Security & Access Control
- **No Secrets in Git**: Never commit API keys, credentials, or `.env` files. Commit `.env.example` only.
- **Least Privilege**: Enforce `owner`, `staff`, and `admin` (platform administrator) boundaries in both UI guards and `firestore.rules`.
- **Zero Client Trust**: Never trust client-submitted totals, derived balances, privilege flags, or cross-business IDs. Validate types, ranges, ownership, and membership in Firestore Security Rules.

## 4. Spark Free-Tier Discipline
- **Free Tier Only**: Use Git, Firebase Authentication (Email/Password & Google Sign-In; **never SMS/Phone auth**), and Cloud Firestore on the free Spark plan only. No Cloud Functions, Cloud Run, Firebase Storage, or paid APIs.
- **Low Read/Write Footprint**: Paginate/limit queries, avoid unbounded collection listeners, and batch related reads cleanly.

## 5. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect the minimum personal data needed for credit record-keeping (customer name, optional phone/landmark note).
- Keep business records strictly isolated per business tenant.

## 6. CreditBook GH Specific Product Rules (NON-NEGOTIABLE)
1. **Append-Only Ledger**: Credit entries (`credit_transactions`) and payment entries (`payments`) are **append-only**. Once created, ledger entries are **never edited or deleted**.
2. **Corrections via Reversing Entries**: Mistakes are corrected solely by appending an explicit reversing/adjustment ledger entry referencing the original entry ID and reason, preserving 100% audit history.
3. **Derived Balances Only**: Customer and business balances are **always derived from the ledger** (`credit_transactions` and `payments`), never overwritten as mutable balance fields trusted from the browser.
4. **Strict Business Isolation**: Business data (`businesses`, `customers`, `credit_transactions`, `payments`, `reminders`, `settings`) is strictly isolated between businesses; platform administrators manage platform support metadata without reading private business ledgers unnecessarily.

## 7. Engineering Process
- Run unit tests, Firestore Emulator rules tests, and production PWA builds before completing tasks.
- Keep `docs/` and `docs/CHANGELOG.md` accurate and honest. Make clean, atomic commits.
