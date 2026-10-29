# Data Model — CreditBook GH

All collections live in Cloud Firestore (Standard edition on Spark Free Plan). All monetary fields end in `Pesewas` and are stored as safe integers (`is int` in `firestore.rules`).

## Collections

### 1. `users/{uid}`
- `uid`: `string` (matches `request.auth.uid`)
- `fullName`: `string` (`1..120` chars)
- `email`: `string`
- `platformRole`: `'user' | 'admin'` (users can only self-create `'user'`)
- `activeBusinessId`: `string | null`
- `createdAt`: `string` (ISO-8601 UTC / `Africa/Accra`)

### 2. `businesses/{businessId}`
- `id`: `string`
- `ownerUid`: `string` (immutable after creation)
- `name`: `string` (e.g., `"Abena Provision & Cold Store"`)
- `category`: `string` (e.g., `"Provision Shop"`, `"Pharmacy"`, `"Spare Parts"`)
- `location`: `string` (e.g., `"Madina Zongo Junction, Accra"`)
- `phone`: `string` (Ghana phone format)
- `defaultDueDays`: `number` (integer `1..365`)
- `status`: `'active' | 'archived'`
- `createdAt`: `string`
- `updatedAt`: `string`

### 3. `business_members/{memberDocId}` (`{businessId}_{uid}`)
- `businessId`: `string`
- `uid`: `string`
- `memberName`: `string`
- `memberEmail`: `string`
- `role`: `'owner' | 'staff'`
- `active`: `boolean`
- `addedByUid`: `string`
- `createdAt`: `string`

### 4. `customers/{customerId}`
- `id`: `string`
- `businessId`: `string` (immutable)
- `fullName`: `string` (`1..120` chars)
- `phone`: `string`
- `landmarkOrArea`: `string` (e.g., `"Near Kaneshie Post Office"`)
- `creditLimitPesewas`: `number` (integer `>= 0`)
- `status`: `'active' | 'archived'`
- `createdByUid`: `string`
- `createdAt`: `string`
- `updatedAt`: `string`

### 5. `credit_transactions/{txId}` (**APPEND-ONLY — Never Updated or Deleted**)
- `id`: `string`
- `businessId`: `string`
- `customerId`: `string`
- `entryType`: `'CREDIT' | 'CREDIT_REVERSAL'`
- `amountPesewas`: `number` (positive integer `> 0`; direction determined by `entryType`)
- `itemsSummary`: `string` (`1..500` chars, e.g., `"2x 5kg Royal Aroma Rice, 1L Frytol Oil"`)
- `dueDate`: `string` (`YYYY-MM-DD` in `Africa/Accra`)
- `reversesEntryId`: `string | null` (required when `entryType == 'CREDIT_REVERSAL'`)
- `reversalReason`: `string | null`
- `recordedByUid`: `string`
- `recordedByName`: `string`
- `businessDate`: `string` (`YYYY-MM-DD`)
- `createdAt`: `string`

### 6. `payments/{paymentId}` (**APPEND-ONLY — Never Updated or Deleted**)
- `id`: `string`
- `businessId`: `string`
- `customerId`: `string`
- `entryType`: `'PAYMENT' | 'PAYMENT_REVERSAL'`
- `amountPesewas`: `number` (positive integer `> 0`)
- `method`: `'CASH' | 'MOMO' | 'BANK_TRANSFER'`
- `referenceNote`: `string` (e.g., `"MTN MoMo Ref 29481023"`)
- `reversesEntryId`: `string | null` (required when `entryType == 'PAYMENT_REVERSAL'`)
- `reversalReason`: `string | null`
- `recordedByUid`: `string`
- `recordedByName`: `string`
- `businessDate`: `string` (`YYYY-MM-DD`)
- `createdAt`: `string`

### 7. `reminders/{reminderId}`
- `id`: `string`
- `businessId`: `string`
- `customerId`: `string`
- `channel`: `'WHATSAPP' | 'SMS' | 'CALL_LOG'`
- `messageText`: `string` (`1..1000` chars)
- `snapshotBalancePesewas`: `number` (integer `>= 0`)
- `createdByUid`: `string`
- `createdAt`: `string`

### 8. `settings/{businessId}`
- `businessId`: `string`
- `politeReminderTone`: `'FORMAL' | 'FRIENDLY_GHANA'`
- `overdueGraceDays`: `number` (`0..30`)
- `aiWordingEnabled`: `boolean` (default `false`)
- `updatedByUid`: `string`
- `updatedAt`: `string`

### 9. `support_tickets/{ticketId}` & `audit_logs/{logId}` (Platform Support & Audit)
- `support_tickets`: Allows business owners to request platform support without exposing customer debt ledgers; readable/updatable by ticket creator and `platformRole == 'admin'`.
- `audit_logs`: Append-only record of sensitive role changes, reversals, and platform admin actions (`actorUid`, `businessId`, `action`, `targetId`, `details`, `createdAt`).
