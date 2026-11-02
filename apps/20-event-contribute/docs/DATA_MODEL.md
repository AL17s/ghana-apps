# Data Model — EventContribute

All monetary amounts are stored as **integer pesewas** (`1 GHS = 100 pesewas`). `pledges` (promised) and `contributions` (received) are stored in separate append-only collections.

## Collections

### 1. `users/{uid}`
- `uid`, `fullName`, `email`, `platformRole` (`'user' | 'admin'`), `activeEventId` (`string | null`), `createdAt`, `updatedAt?`

### 2. `events/{eventId}`
- `id`, `ownerUid` (immutable), `title`, `eventCategory` (`'FUNERAL_THANKSGIVING' | 'CHURCH_HARVEST' | 'WEDDING_DOWRY' | 'OLD_STUDENTS_REUNION' | 'COMMUNITY_DEVELOPMENT'`), `location`, `eventDate` (`YYYY-MM-DD`), `honoreeOrTheme`, `defaultExpectedPerMemberPesewas` (`int >= 0`), `targetBudgetPesewas` (`int >= 0`), `status` (`'active' | 'concluded' | 'archived'`), `createdAt`, `updatedAt`

### 3. `event_members/{memberDocId}`
- `id` (`{eventId}_{uid}` when `uid != null`, else `{eventId}_{rosterKey}`)
- `eventId`, `uid` (`string | null`), `fullName`, `phone`, `memberEmail`, `familyOrGroupBranch`, `role` (`'owner' | 'treasurer' | 'organiser' | 'viewer'`), `expectedContributionPesewas` (`int >= 0`), `active` (`bool`), `addedByUid`, `createdAt`, `updatedAt`

### 4. `organisers/{organiserId}` (`{eventId}_{uid}`)
- `id`, `eventId`, `uid`, `fullName`, `committeeRole`, `role` (`'owner' | 'treasurer' | 'organiser'`), `active` (`bool`), `assignedByUid`, `createdAt`, `updatedAt`

### 5. `pledges/{pledgeId}` (APPEND-ONLY — Promised Only)
- `id`, `eventId`, `memberId` (`string | null`), `contributorName`, `contributorPhone`, `entryType` (`'PLEDGE' | 'PLEDGE_REVERSAL'`), `amountPesewas` (`int > 0`), `dueDate` (`YYYY-MM-DD`), `note`, `reversesEntryId` (`string | null`), `reversalReason` (`string | null`), `recordedByUid`, `recordedByName`, `businessDate` (`YYYY-MM-DD`), `createdAt`

### 6. `contributions/{contributionId}` (APPEND-ONLY — Received Only)
- `id`, `eventId`, `memberId` (`string | null`), `contributorName`, `contributorPhone`, `linkedPledgeId` (`string | null`), `entryType` (`'CONTRIBUTION' | 'CONTRIBUTION_REVERSAL'`), `amountPesewas` (`int > 0`), `paymentId`, `channel` (`'MOMO' | 'CASH_TABLE' | 'BANK_TRANSFER'`), `receiptNumber`, `acknowledgementNote`, `reversesEntryId` (`string | null`), `reversalReason` (`string | null`), `recordedByUid`, `recordedByName`, `businessDate` (`YYYY-MM-DD`), `createdAt`

### 7. `payments/{paymentId}` (APPEND-ONLY)
- `id`, `eventId`, `direction` (`'INBOUND' | 'OUTBOUND' | 'REVERSAL'`), `linkedRecordId`, `partyName`, `amountPesewas` (`int > 0`), `channel` (`'MOMO' | 'CASH_TABLE' | 'BANK_TRANSFER'`), `referenceCode`, `recordedByUid`, `recordedByName`, `businessDate`, `createdAt`

### 8. `expenses/{expenseId}` (APPEND-ONLY)
- `id`, `eventId`, `category`, `vendorName`, `entryType` (`'EXPENSE' | 'EXPENSE_REVERSAL'`), `amountPesewas` (`int > 0`), `channel` (`'MOMO' | 'CASH_TABLE' | 'BANK_TRANSFER'`), `receiptRef`, `reversesEntryId` (`string | null`), `reversalReason` (`string | null`), `recordedByUid`, `recordedByName`, `businessDate`, `createdAt`

### 9. `announcements/{announcementId}`, `reports/{reportId}`, `settings/{eventId}`, `audit_logs/{logId}`, `support_tickets/{ticketId}`
- `announcements`: `id`, `eventId`, `title`, `body`, `audience` (`'ALL_MEMBERS' | 'COMMITTEE_ONLY'`), `pinned`, `postedByUid`, `postedByName`, `createdAt`, `updatedAt`
- `reports`: `id`, `eventId`, `reportTitle`, `asOfDate`, `expectedTotalPesewas`, `pledgedNetPesewas`, `receivedNetPesewas`, `outstandingTotalPesewas`, `expensesNetPesewas`, `remainingBalancePesewas`, `publishedByUid`, `publishedByName`, `createdAt`
- `settings`: `eventId`, `aiWordingEnabled`, `showDonorAmountsToViewers`, `defaultAcknowledgementPrefix`, `updatedByUid`, `updatedAt`
- `audit_logs`: `id`, `actorUid`, `actorName`, `eventId` (`string | null`), `action`, `targetId`, `details`, `createdAt`
- `support_tickets`: `id`, `createdByUid`, `eventTitle`, `subject`, `message`, `status`, `resolutionNote`, `createdAt`, `updatedAt`
