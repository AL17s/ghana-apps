# Test Plan & Spark Quota Estimate — ChopMoney
- **Unit (`tests/householdLedger.unit.test.ts`)**: Weekly budget remaining, over-budget negative variance, average daily spend, category percentages, food spend subtotal, market list estimate, and monthly net cashflow.
- **Rules (`tests/firestore.rules.test.ts`, port `8098`)**: Blocks unauthenticated reads, cross-household reads/writes, member reading `income`/`savings_goals` when `canViewIncomeAndSavings == false`, and privilege escalation to `platform_admin`.
- **Spark Quota (100 DAU)**: ~1,800 reads/day (3.6% of 50k limit), ~300 writes/day (1.5% of 20k limit).
