# Architecture & Product Decisions — ChopMoney

## ADR-001: Household Isolation & Owner-Granted Member Scopes
- **Decision**: `household_members/{householdId}_{uid}` stores `memberRole: 'owner' | 'member'` and granular boolean permissions (`canViewFoodAndMarket`, `canAddExpense`, `canViewBills`, `canViewIncomeAndSavings`, `canViewMonthlyReport`). Only the `ownerUid` can grant/revoke member permissions in `firestore.rules`.

## ADR-002: Deterministic Weekly Chop-Money & Monthly Calculations
- **Decision**: Weekly budget remaining (`weeklyLimitPesewas - spentThisWeekPesewas`), average daily spend (`spentPesewas / elapsedDays`), category totals, and savings target progress are computed strictly from integer-pesewa ledger entries in `householdLedger.ts`.

## ADR-003: Non-Private Platform Admin Scope & AI Rules
- **Decision**: `platform_admin` can manage public `system_categories` (such as Food & Ingredients, Transport & Trotro, ECG & Water Bills, Health & School) and view `audit_logs`, without accessing private household ledgers. `VITE_ENABLE_AI=false` by default; `spendingCoachService.ts` summarises only pre-computed integer totals.
