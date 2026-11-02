# Data Model — SusuManager Ghana

All monetary amounts are stored as **integer pesewas** (`1 GHS = 100 pesewas`). Balances and pot reconciliations are **derived** from append-only ledgers (`contributions`, `payments`, `payouts`) and never stored as mutable counters.

## Collections

### 1. `users/{uid}`
- `uid`: `string` (immutable)
- `fullName`: `string`
- `email`: `string`
- `platformRole`: `'user' | 'admin'`
- `activeGroupId`: `string | null`
- `createdAt`: `string` (ISO-8601)

### 2. `groups/{groupId}`
- `id`: `string`
- `ownerUid`: `string` (immutable)
- `name`: `string`
- `groupType`: `'ROTATING_SUSU' | 'WELFARE_ASSOCIATION' | 'INDIVIDUAL_COLLECTOR'`
- `location`: `string`
- `cycleName`: `string`
- `frequency`: `'DAILY' | 'WEEKLY' | 'MONTHLY'`
- `standardContributionPesewas`: `number` (`int > 0`)
- `custodyDisclaimerAccepted`: `boolean` (`true`)
- `status`: `'active' | 'archived'`
- `createdAt`, `updatedAt`: `string`

### 3. `group_members/{memberDocId}`
- `id`: `string` (`{groupId}_{uid}` for authenticated app members, or `{groupId}_{rosterKey}` when `uid == null`)
- `groupId`: `string` (immutable)
- `uid`: `string | null` (immutable once bound)
- `memberName`: `string`
- `phone`: `string`
- `memberEmail`: `string` (optional/empty for offline roster traders)
- `role`: `'owner' | 'treasurer' | 'member'`
- `rotationOrder`: `number` (`int >= 1`)
- `active`: `boolean`
- `addedByUid`: `string`
- `createdAt`, `updatedAt`: `string`

### 4. `schedules/{scheduleId}`
- `id`: `string`
- `groupId`: `string` (immutable)
- `scheduleType`: `'CONTRIBUTION_PERIOD' | 'PAYOUT_TURN'`
- `periodCode`: `string` (e.g. `2026-W42`)
- `label`: `string`
- `dueDate`: `string` (`YYYY-MM-DD`)
- `expectedAmountPesewas`: `number` (`int > 0`)
- `beneficiaryMemberId`: `string | null`
- `beneficiaryName`: `string | null`
- `rotationOrder`: `number` (`int >= 1`)
- `status`: `'scheduled' | 'completed' | 'cancelled'`
- `createdByUid`: `string`
- `createdAt`, `updatedAt`: `string`

### 5. `contributions/{contributionId}` (APPEND-ONLY)
- `id`: `string`
- `groupId`: `string`
- `memberId`: `string`
- `memberName`: `string`
- `scheduleId`: `string | null`
- `periodCode`: `string`
- `entryType`: `'CONTRIBUTION' | 'CONTRIBUTION_REVERSAL'`
- `amountPesewas`: `number` (`int > 0`)
- `paymentId`: `string`
- `method`: `'CASH_RECORD' | 'MOMO_RECORD' | 'BANK_SLIP_RECORD'`
- `receiptRef`: `string`
- `reversesEntryId`: `string | null`
- `reversalReason`: `string | null`
- `recordedByUid`, `recordedByName`: `string`
- `businessDate`: `string` (`YYYY-MM-DD`)
- `createdAt`: `string`

### 6. `payments/{paymentId}` (APPEND-ONLY)
- `id`: `string`
- `groupId`: `string`
- `memberId`: `string`
- `memberName`: `string`
- `direction`: `'INBOUND_RECORD' | 'OUTBOUND_RECORD' | 'REVERSAL_RECORD'`
- `linkedLedgerId`: `string`
- `amountPesewas`: `number` (`int > 0`)
- `channel`: `'CASH_RECORD' | 'MOMO_RECORD' | 'BANK_SLIP_RECORD'`
- `externalReference`: `string`
- `recordedByUid`, `recordedByName`: `string`
- `businessDate`: `string` (`YYYY-MM-DD`)
- `createdAt`: `string`

### 7. `payouts/{payoutId}` (APPEND-ONLY)
- `id`: `string`
- `groupId`: `string`
- `beneficiaryMemberId`: `string`
- `beneficiaryName`: `string`
- `scheduleId`: `string | null`
- `entryType`: `'PAYOUT' | 'PAYOUT_REVERSAL'`
- `amountPesewas`: `number` (`int > 0`)
- `method`: `'CASH_RECORD' | 'MOMO_RECORD' | 'BANK_SLIP_RECORD'`
- `witnessNote`: `string`
- `reversesEntryId`: `string | null`
- `reversalReason`: `string | null`
- `recordedByUid`, `recordedByName`: `string`
- `businessDate`: `string` (`YYYY-MM-DD`)
- `createdAt`: `string`

### 8. `settings/{groupId}`
- `groupId`: `string`
- `allowMemberDirectoryView`: `boolean`
- `gracePeriodDays`: `number` (`int >= 0`)
- `nonCustodialBannerAck`: `boolean`
- `updatedByUid`: `string`
- `updatedAt`: `string`

### 9. `audit_logs/{logId}` (APPEND-ONLY) & `support_tickets/{ticketId}`
- `audit_logs`: `id`, `actorUid`, `actorName`, `groupId` (`string | null`), `action`, `targetId`, `details`, `createdAt`
- `support_tickets`: `id`, `createdByUid`, `groupName`, `subject`, `message`, `status`, `resolutionNote`, `createdAt`, `updatedAt`
