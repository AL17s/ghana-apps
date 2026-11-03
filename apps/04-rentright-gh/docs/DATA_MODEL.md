# Data Model — RentRight GH

All monetary values are stored as **integer pesewas** (`1 GHS = 100 pesewas`).

## Collections

### 1. `users/{uid}`
- `uid`: string (must match `request.auth.uid`)
- `displayName`: string (2–80 chars)
- `email`: string
- `role`: `'tenant' | 'landlord' | 'property_manager' | 'moderator' | 'admin'` (clients can only self-create `'tenant'`, `'landlord'`, or `'property_manager'`)
- `city`: string
- `createdAt`: string (ISO 8601)

### 2. `properties/{propertyId}`
- `ownerUid`: string
- `managerUid`: string (`""` if none)
- `title`: string
- `neighbourhood`: string
- `city`: string
- `landmarkDirections`: string
- `unitCount`: integer (`>= 1`)
- `monthlyAskPesewas`: integer (`> 0`)
- `isPublicListing`: boolean
- `moderationStatus`: `'APPROVED' | 'PENDING' | 'ARCHIVED'`
- `createdAt`: string

### 3. `tenancies/{tenancyId}` (Private Tri-Party Only)
- `propertyId`: string
- `propertyTitle`: string
- `unitLabel`: string
- `landlordUid`: string
- `landlordName`: string
- `tenantUid`: string
- `tenantName`: string
- `managerUid`: string (`""` when no manager is assigned)
- `managerName`: string
- `startDate`: string (`YYYY-MM-DD`)
- `agreedMonthlyRentPesewas`: integer (`> 0`)
- `advanceMonthsAgreed`: integer (`1..60`)
- `securityDepositPesewas`: integer (`>= 0`)
- `keyTermsSummary`: string
- `status`: `'ACTIVE' | 'ENDED'`
- `createdAt`: string

### 4. `rent_payments/{paymentId}` (Private Tri-Party Only, Immutable Core Ledger)
- `tenancyId`: string
- `landlordUid`: string (must match parent tenancy)
- `tenantUid`: string (must match parent tenancy)
- `managerUid`: string (must match parent tenancy)
- `amountPesewas`: integer (`> 0`, immutable after creation)
- `paymentDate`: string (`YYYY-MM-DD`, immutable after creation)
- `channel`: `'MOMO' | 'BANK_TRANSFER' | 'CASH'`
- `receiptReference`: string
- `recordedByUid`: string (`request.auth.uid`)
- `verifiedByCounterparty`: boolean
- `note`: string
- `createdAt`: string

### 5. `maintenance_requests/{requestId}` (Private Tri-Party Only)
- `tenancyId`: string
- `propertyTitle`: string
- `unitLabel`: string
- `landlordUid`: string
- `tenantUid`: string
- `managerUid`: string
- `title`: string
- `category`: `'PLUMBING' | 'ELECTRICAL' | 'ROOFING' | 'SECURITY' | 'GENERAL'`
- `urgency`: `'LOW' | 'MEDIUM' | 'URGENT'`
- `description`: string
- `photoReferenceUrl`: string (optional `https://` reference; no Firebase Storage)
- `estimatedCostPesewas`: integer (`>= 0`)
- `status`: `'OPEN' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'`
- `statusHistory`: list of `{ status, actorUid, timestamp, note }`
- `createdByUid`: string
- `createdAt`: string
- `updatedAt`: string

### 6. `rent_reminders/{reminderId}` (Private Tri-Party Only)
- `tenancyId`: string
- `landlordUid`: string
- `tenantUid`: string
- `managerUid`: string
- `triggerDaysBeforeExpiry`: integer (`7..180`)
- `channelNote`: string
- `acknowledgedByTenant`: boolean
- `createdAt`: string

### 7. `informational_guides/{guideId}` & `moderation_logs/{logId}`
- `informational_guides`: Publicly readable non-legal-advice educational checklists; writable only by `moderator`/`admin` (`isLegalAdvice` must always be `false`).
- `moderation_logs`: Readable/appendable only by `moderator`/`admin` to audit public property listing reviews and guide changes.
