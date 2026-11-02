# Security & Privacy Posture — SusuManager Ghana

## 1. Non-Custodial Guardrails
- SusuManager Ghana never connects to MoMo collection APIs, bank accounts, or wallets in v1.
- Every group creation requires `custodyDisclaimerAccepted == true` enforced in UI and `firestore.rules`.

## 2. Role & Group Isolation Matrix
- **Group Isolation**: Every group document and ledger record requires active membership in `group_members/{groupId}_{request.auth.uid}`. Cross-group reads and writes are rejected by `firestore.rules`.
- **Group Owner (`owner`)**: Full group configuration, member/role management (`treasurer`, `member`), schedules, contributions, payouts, reversals, and settings.
- **Treasurer (`treasurer`)**: Can create/update schedules and append contributions, payments, payouts, reversals, and audit logs. Blocked from altering `groups` ownership, `group_members` roles, or `settings`.
- **Member Viewer (`member`)**: Strictly read-only access within their active group (`groups`, `group_members`, `schedules`, `contributions`, `payments`, `payouts`, `audit_logs`, `settings`). Blocked from creating/modifying any financial or schedule records.
- **Platform Admin (`admin`)**: Restricted to `users`, `support_tickets`, and platform `audit_logs`. Blocked from reading private susu ledgers unless explicitly a member of that group.

## 3. Append-Only Integrity Without Cloud Functions
- `contributions`, `payments`, `payouts`, and `audit_logs` enforce `allow update, delete: if false`.
- Reversals (`CONTRIBUTION_REVERSAL`, `PAYOUT_REVERSAL`) require non-empty `reversesEntryId` and `reversalReason` enforced in Firestore rules.
- All pesewa amounts are validated as positive integers (`is int && > 0`).

## 4. Spark Quota Budget (100 Active Groups)
- Bounded queries (`where('groupId', '==', groupId)`, `limit(...)`) with zero unbounded listeners:
  - ~100 groups * 4 active viewers/officers * ~22 reads/day = **~8,800 reads/day** (< 18% of 50,000 Spark free daily reads).
  - ~100 groups * ~12 contribution/payment/audit writes/day = **~1,200 writes/day** (6% of 20,000 Spark free daily writes).

## 5. Ghana Data Protection Act, 2012 (Act 843)
- Collects only name, phone/email, and group contribution records. No Ghana Card NINs, bank account PINs, or MoMo PINs are collected.
