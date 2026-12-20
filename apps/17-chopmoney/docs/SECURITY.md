# Security & Privacy — ChopMoney
- **Household Isolation**: `household_members/{householdId}_{auth.uid}` gates every read/write across `income`, `expenses`, `budgets`, `shopping_lists`, `savings_goals`, and `bills`.
- **Owner Permission Enforcement**: Even within the same household, `income`, `savings_goals`, and `bills` enforce member flags (`canViewIncomeAndSavings`, `canViewBills`) in Firestore rules, and `household_members` permission edits are restricted exclusively to `households/{householdId}.ownerUid`.
- **Platform Admin Isolation**: `platform_admin` is blocked from self-escalation (`users/{uid}`) and writes only non-private `system_categories` (never household finances).
