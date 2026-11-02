# DATA_MODEL.md — SikaSense Firestore Schema

All amounts are stored as **integer pesewas** (`1 GHS = 100 pesewas`).

## Collections
1. **`users/{uid}`**: `uid`, `fullName`, `email`, `role` (`'user' | 'admin'`), `onboardingCompleted` (`bool`), `createdAt`, `updatedAt`
2. **`incomes/{incomeId}`** (Strictly Private `uid == request.auth.uid`): `id`, `uid`, `sourceName`, `categoryId`, `amountPesewas` (`int > 0`), `channel` (`'MOMO' | 'BANK' | 'CASH'`), `monthKey` (`YYYY-MM`), `businessDate` (`YYYY-MM-DD`), `note`, `archived` (`bool`), `createdAt`, `updatedAt`
3. **`expenses/{expenseId}`** (Strictly Private `uid == request.auth.uid`): `id`, `uid`, `merchantOrPayee`, `categoryId`, `amountPesewas` (`int > 0`), `channel` (`'MOMO' | 'BANK' | 'CASH'`), `monthKey` (`YYYY-MM`), `businessDate` (`YYYY-MM-DD`), `note`, `archived` (`bool`), `createdAt`, `updatedAt`
4. **`categories/{categoryId}`**: `id`, `uid` (`string | null` — `null` when `isSystem == true`), `name`, `kind` (`'INCOME' | 'EXPENSE'`), `isSystem` (`bool`), `active` (`bool`), `createdAt`, `updatedAt`
5. **`budgets/{budgetId}`** (Deterministic `{uid}_{monthKey}_{categoryId}`, Strictly Private): `id`, `uid`, `monthKey` (`YYYY-MM`), `categoryId` (`'OVERALL'` or category ID), `limitPesewas` (`int > 0`), `updatedAt`, `createdAt`
6. **`savings_goals/{goalId}`** (Strictly Private `uid == request.auth.uid`): `id`, `uid`, `title`, `targetPesewas` (`int > 0`), `savedPesewas` (`int >= 0`), `targetDate` (`YYYY-MM-DD`), `note`, `active` (`bool`), `createdAt`, `updatedAt`
7. **`bills/{billId}`** (Strictly Private `uid == request.auth.uid`): `id`, `uid`, `title`, `categoryId`, `amountPesewas` (`int > 0`), `dueDate` (`YYYY-MM-DD`), `status` (`'upcoming' | 'paid'`), `paidAt` (`string | null`), `createdAt`, `updatedAt`
8. **`recurring_items/{itemId}`** (Strictly Private `uid == request.auth.uid`): `id`, `uid`, `title`, `kind` (`'INCOME' | 'EXPENSE'`), `categoryId`, `amountPesewas` (`int > 0`), `frequency` (`'WEEKLY' | 'MONTHLY'`), `nextRunDate` (`YYYY-MM-DD`), `active` (`bool`), `createdAt`, `updatedAt`
9. **`settings/{uid}`** (Strictly Private `uid == request.auth.uid`): `uid`, `paydayDayOfMonth` (`int 1..28`), `defaultChannel` (`'MOMO' | 'BANK' | 'CASH'`), `aiInsightsPreview` (`bool`), `updatedAt`
10. **`platform_settings/{docId}`**: `id`, `maintenanceNotice`, `maxCustomCategoriesPerUser` (`int`), `updatedByUid`, `updatedAt`
11. **`audit_logs/{logId}`** (Admin Append-Only): `id`, `actorUid`, `actorName`, `action`, `targetId`, `details`, `createdAt`
