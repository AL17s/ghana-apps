# AGENTS.md — SikaSense Permanent Engineering & Product Rules

## 1. Product-Specific Rules for SikaSense (Non-Negotiable)
1. **Strict Per-User Financial Privacy**: All personal finance records (`incomes`, `expenses`, `budgets`, `savings_goals`, `bills`, `recurring_items`, `settings`, and user-owned `categories`) are **strictly private to each user** (`uid == request.auth.uid`).
2. **Administrators Blocked From Personal Finance Records**: Platform administrators MUST be blocked by Firestore Security Rules from reading, listing, modifying, or deleting any user's personal finance records. Administrators manage ONLY system-wide default `categories` (`isSystem == true`), non-private `platform_settings`, and admin `audit_logs`.
3. **Pattern Descriptions Only — Zero Financial Advice**: Financial insights MUST describe historical and current stored patterns only (e.g., category share, month-over-month spending delta, remaining budget). Never give investment recommendations, promise returns, or offer financial/tax/credit advice.

## 2. Ghana Context & Money Integrity
- **Currency**: Store every monetary amount as **integer pesewas** (`1 GHS = 100 pesewas`). Parse user GHS strings deterministically (`parseGHSToPesewas`) and format as `GHS` only for display (`formatGHS`).
- **Deterministic Calculations**: Monthly income, spending, remaining budget, category totals, and savings goal progress are computed by unit-tested TypeScript functions (`financeEngine.ts`) — never AI and never trusted from unvalidated client totals.
- **Timezone & Sample Data**: Use `Africa/Accra` time and authentic Ghanaian household categories (Trotro & Fuel, Chop Money & Market, ECG Prepaid, GWCL Water, MTN/Telecel Data, Rent Advance Reserve, NHIS & Pharmacy, Family/Church Contributions). Zero lorem ipsum.
- **Mobile-First UX**: `360px`–`430px` Android phones first, scaling cleanly to desktop, `>= 44px` touch targets, accessible labels, and zero horizontal overflow.

## 3. Infrastructure, Security & Privacy (Spark Free Plan Only)
- Free Firebase Spark plan only (Git, Firebase Auth Email/Password + Google Sign-In, Cloud Firestore Standard). No Blaze, Cloud Functions, Cloud Run, Firebase Storage, or SMS auth.
- Follow Ghana's Data Protection Act, 2012 (Act 843) data minimisation principles.
- AI is **off by default** (`VITE_ENABLE_AI=false`) behind a clean service interface with deterministic pattern fallback and zero secrets in frontend code.
