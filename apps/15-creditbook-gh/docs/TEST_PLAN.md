# Test Plan & Quota Estimate — CreditBook GH

## 1. Automated Unit Tests (`tests/ledger.unit.test.ts`)
- Pesewa conversion and GHS formatting (`parseGHSToPesewas`, `formatGHS`).
- Derived customer balance from `CREDIT`, `CREDIT_REVERSAL`, `PAYMENT`, and `PAYMENT_REVERSAL` entries.
- Partial payments, full settlement, overpayment edge cases, and reversing entry reconciliation.
- Overdue status and days-overdue calculation in `Africa/Accra` (`YYYY-MM-DD`), respecting business grace days.
- Daily & monthly summary aggregation and debtor ageing buckets (`Current`, `1–14 days`, `15–30 days`, `30+ days`).
- Reminder template generation (deterministic, never altering pesewa figures).

## 2. Firestore Emulator Security Rules Tests (`tests/firestore.rules.test.ts`)
Executed locally via `firebase emulators:exec --only firestore`:
1. **Unauthorised Read Blocked**: Unauthenticated user cannot read `customers` or `credit_transactions`.
2. **Unauthorised Write Blocked**: Non-member user cannot create a `credit_transaction` or `payment`.
3. **Privilege Escalation Blocked**: Ordinary user cannot create or update `users/{uid}` with `platformRole: 'admin'`, nor add themselves to `business_members` as `'owner'`.
4. **Cross-Tenant Access Blocked**: Owner of Business B (`Kumasi Adum Spare Parts`) cannot read or write records belonging to Business A (`Abena Provision & Cold Store`).
5. **Append-Only Ledger Enforced**: Even the business owner cannot `updateDoc` or `deleteDoc` an existing `credit_transaction` or `payment` — only append a reversing entry.
6. **Platform Admin Isolation**: Platform admin can read/update `support_tickets`, but is blocked from reading private business `credit_transactions`.

## 3. Spark Free-Tier Quota Estimate (100 Active Businesses / Day)
- **Firestore Spark Daily Free Limits**: `50,000 reads/day`, `20,000 writes/day`, `20,000 deletes/day`, `1 GiB storage`.
- **Estimated Usage per Active Trader/Day**:
  - Sign-in & session resume: 3 reads (`users`, `businesses`, `settings`)
  - Customer & recent ledger load (paginated `limit(100)` with local IndexedDB persistence): ~45 reads on cold load, ~10 incremental reads across the day = **~58 reads/user/day** -> **5,800 reads/day for 100 active users** (~11.6% of Spark 50,000 read limit).
  - Average daily writes: ~8 credit entries + ~6 payment entries + ~2 reminders = **16 writes/user/day** -> **1,600 writes/day for 100 active users** (8.0% of Spark 20,000 write limit).
- **Verdict**: Comfortably within Firebase Spark free tier with >85% headroom.
