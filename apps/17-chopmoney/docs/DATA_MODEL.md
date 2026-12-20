# Data Model — ChopMoney
1. `users/{uid}`: `{ uid, email, displayName, role: 'household_owner' | 'household_member' | 'platform_admin', householdId, createdAt, updatedAt }`
2. `households/{householdId}`: `{ id, name, ownerUid, city, currency: 'GHS', createdAt, updatedAt }`
3. `household_members/{householdId}_{uid}`: `{ id, householdId, uid, displayName, memberRole: 'owner' | 'member', canViewBills: boolean, canViewIncomeAndSavings: boolean, canViewMonthlyReport: boolean, canAddExpense: boolean, active: boolean, updatedAt }`
4. `budgets/{budgetId}`: `{ id, householdId, weekStartDate, weeklyLimitPesewas: int, foodCapPesewas: int, updatedByUid, updatedAt }`
5. `income/{incomeId}`: `{ id, householdId, contributorName, sourceLabel, amountPesewas: int, receivedDate, recordedByUid, createdAt }`
6. `expenses/{expenseId}`: `{ id, householdId, categoryId, categoryLabel, description, amountPesewas: int, spentDate, recordedByUid, createdAt }`
7. `shopping_lists/{itemId}`: `{ id, householdId, itemName, quantityLabel, estimatedPesewas: int, purchased: boolean, updatedAt }`
8. `bills/{billId}`: `{ id, householdId, providerLabel, amountPesewas: int, dueDate, paid: boolean, updatedAt }`
9. `savings_goals/{goalId}`: `{ id, householdId, title, targetPesewas: int, savedPesewas: int, updatedAt }`
10. `system_categories/{catId}` (Non-private platform admin): `{ id, name, active }`
11. `audit_logs/{logId}`: `{ id, actorUid, scope: 'platform' | 'household', action, targetId, summary, createdAt }`
