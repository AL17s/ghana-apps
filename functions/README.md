# Firebase Cloud Functions v2 (Blaze Plan Upgrade Package)

Server-side triggers, scheduled Africa/Accra expiry cleanup, deterministic integer-pesewa ledger rollups, and privileged role assignment callable (`assignPrivilegedRole`).

## Functions Included
1. **`expireDatedRecordsDaily`** (`onSchedule` `0 1 * * *` `Africa/Accra`): Marks expired `jobs` (#09 JobBridge), `produce_listings` (#12 FarmLink), and expired `share_tokens` (#19 DeliveryAddress).
2. **`syncEmployerVerificationToJobs`** (`onDocumentUpdated` `employers/{employerId}`): Automatically sets `employerVerified` on all employer job documents and archives active jobs if suspended (#09 JobBridge).
3. **`rollupLedgerBalance`** (`onDocumentWritten` `ledger_entries/{entryId}`): Deterministic server-side integer pesewa balance reconciliation across customer/event/student/group ledgers.
4. **`assignPrivilegedRole`** (`onCall`): Strictly validates caller is an existing `administrator`/`platform_admin`, sets Firebase custom claims + Firestore role doc, and writes an immutable `audit_logs` entry.
