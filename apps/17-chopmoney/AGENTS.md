# AGENTS.md — ChopMoney Permanent Engineering Rules

## 1. Ghana Context
- **Currency**: Store every budget, income/contribution, market item, bill, expense, and savings amount as integer pesewas (`1 GHS = 100 pesewas`) and format as `GHS` only for display via `formatGHS`.
- **Timezone**: `Africa/Accra` (`GMT+0`) across weekly periods, daily spending averages, bill due dates, and monthly summaries.
- **Sample Data**: Authentic Ghanaian households, chop-money items (yam/plantain, tomatoes/pepper from Makola, ECG prepaid credit, GWCL water bill, trotro fare, LPG gas cylinder refill) and names. Zero lorem ipsum.
- **Mobile & Bandwidth**: Designed for `360px–430px` mid-range Android devices with fast offline-capable ledger storage and `>= 44px` touch targets.

## 2. Money & Deterministic Calculations
- Store all amounts as integer pesewas (`amountPesewas`, `weeklyLimitPesewas`, `targetPesewas`).
- All calculations (remaining weekly chop money, average daily spend, category breakdown, monthly total, savings progress) come from **deterministic code only** (`householdLedger.ts`) — never AI.

## 3. Security & Spark Free-Tier Discipline
- **Spark Plan Only**: Git, Firebase Authentication (Email/Password + Google Sign-In) and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid APIs.
- **Zero Secrets**: `.env.example` only in Git.
- **Least Privilege**: Validate types/ranges in UI and `firestore.rules`. Platform admins govern non-private system categories & support only — never browse private household expenses unnecessarily.

## 4. ChopMoney Specific Rules (NON-NEGOTIABLE)
1. **Strict Household Isolation**: Household data (`income`, `expenses`, `budgets`, `shopping_lists`, `savings_goals`, `bills`) is strictly isolated between households (`household_members/{householdId}_{uid}`).
2. **Owner-Controlled Member Permissions**: Members (`household_members.permissions`) ONLY see sections the household owner allows (e.g. `canViewIncome`, `canViewSavings`, `canAddExpense`).
3. **Deterministic Amounts Only**: AI (`VITE_ENABLE_AI=false` by default) may explain stored spending patterns in plain language, but all amounts come from deterministic TypeScript calculations only.

## 5. Process
- Run unit tests, live Firestore Emulator rules tests, and production PWA build before finishing.
- Update `docs/*.md` and `CHANGELOG.md` and report honestly.
