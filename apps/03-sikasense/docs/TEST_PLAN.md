# TEST_PLAN.md — SikaSense Verification & Spark Quota Estimate

## 1. Deterministic Finance Engine Unit Tests (`tests/financeEngine.unit.test.ts`)
- Computes monthly income, monthly spending, net cashflow, overall & category remaining budgets, and category share percentages in integer pesewas without floating-point errors.
- Computes savings goal progress percentage and remaining pesewas accurately, excluding archived entries.
- Generates descriptive pattern insights (e.g. highest spending category, budget utilisation) without investment or financial advice language.

## 2. Live Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
1. Unauthenticated read/write blocked across all collections.
2. Privilege escalation (`role: 'admin'` self-assign & user editing system categories `isSystem: true`) blocked.
3. Cross-user isolation: User B cannot read, update, or delete User A's `incomes`, `expenses`, `budgets`, or `savings_goals`.
4. **Hard Admin Privacy Block**: Verified `admin` user is **blocked** from reading User A's `incomes`, `expenses`, `budgets`, `savings_goals`, `bills`, `recurring_items`, and `settings`, while allowed to manage system `categories` and append `audit_logs`.
5. Integer pesewa bounds (`amountPesewas > 0`) and immutable `audit_logs` enforced.

## 3. Spark Free-Tier Read/Write Estimate (100 Active Users/Day)
- Per-session snapshot (`incomes`, `expenses`, `categories`, `budgets`, `savings_goals`, `bills`, `recurring_items`, `settings`): ~45 docs * 100 users = `4,500 reads/day` (`9%` of 50,000 daily Spark quota).
- Daily income/expense entries: ~250 writes/day (`1.25%` of 20,000 daily Spark quota).
