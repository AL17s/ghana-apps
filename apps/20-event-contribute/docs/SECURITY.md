# Security & Privacy Posture — EventContribute

## 1. Event Isolation & Role Matrix
- **Event Isolation**: Every private event record requires active membership in `event_members/{eventId}_{request.auth.uid}`. Cross-event reads/writes are blocked in `firestore.rules`.
- **Event Owner (`owner`)**: Full access to event setup, `event_members` & `organisers` role assignment, pledges, contributions, payments, expenses, announcements, reports, and settings.
- **Treasurer (`treasurer`)**: Can record pledges, received contributions, payments, vendor expenses, reversing entries, announcements, and published reports. Cannot alter event ownership or member roles.
- **Organiser (`organiser`)**: Can add roster members (`viewer`), record promised `pledges`, and post `announcements`. Blocked from recording cash/MoMo `contributions`, `payments`, or `expenses`.
- **Member Viewer (`viewer`)**: Read-only access within the event (`ALL_MEMBERS` announcements; `COMMITTEE_ONLY` announcements restricted to committee officers).
- **Platform Admin (`admin`)**: Restricted to `users`, `support_tickets`, and platform `audit_logs` (`eventId == null`). Blocked from reading private family funeral or church ledgers.

## 2. Append-Only Financial Integrity
- `pledges`, `contributions`, `payments`, `expenses`, `reports`, and `audit_logs` enforce `allow update, delete: if false`.
- Reversals (`PLEDGE_REVERSAL`, `CONTRIBUTION_REVERSAL`, `EXPENSE_REVERSAL`) require non-empty `reversesEntryId` and `reversalReason`.

## 3. Spark Free Quota Estimate (100 Active Events)
- Bounded queries (`where('eventId', '==', eventId)`, `limit(...)`):
  - ~100 events * 5 active committee/family viewers * ~20 reads/day = **~10,000 reads/day** (20% of 50,000 Spark free daily reads).
  - ~100 events * ~15 contribution/pledge/expense writes/day = **~1,500 writes/day** (7.5% of 20,000 Spark free daily writes).

## 4. Ghana Data Protection Act, 2012 (Act 843)
- Collects minimum contributor details (name, optional phone/branch) and allows event owners to toggle `showDonorAmountsToViewers` for sensitive family welfare appeals.
