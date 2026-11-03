# Security Model — RentRight GH

## Core Security Guarantees
1. **Tri-Party Isolation (`isTenancyParticipant`)**:
   - A user is a participant on a tenancy iff `request.auth.uid` equals `landlordUid`, `tenantUid`, or (when non-empty) `managerUid`.
   - Unrelated authenticated users, anonymous visitors, `moderator`s, and `admin`s are **strictly denied** read and write access to `tenancies`, `rent_payments`, `maintenance_requests`, and `rent_reminders`.
2. **Parent Tenancy Binding on Child Records**:
   - Creating a `rent_payments`, `maintenance_requests`, or `rent_reminders` document requires verifying via `get(/databases/$(database)/documents/tenancies/$(request.resource.data.tenancyId))` that `landlordUid`, `tenantUid`, and `managerUid` match the parent tenancy verbatim, preventing participant spoofing.
3. **Immutable Dated Payment Ledger**:
   - `rent_payments` cannot be deleted. Core financial fields (`tenancyId`, `amountPesewas`, `paymentDate`, `recordedByUid`, `landlordUid`, `tenantUid`, `managerUid`) cannot be mutated on update; only `verifiedByCounterparty` can be toggled by a counterparty participant.
4. **Role Escalation Prevention**:
   - Clients creating `users/{uid}` may only choose `'tenant'`, `'landlord'`, or `'property_manager'`. Self-assigning `'moderator'` or `'admin'` is rejected by `firestore.rules`.
5. **Spark Quota Estimate (100 Daily Active Users)**:
   - ~14 reads/user/day = `1,400 reads/day` (< 3% of 50,000 Spark free daily reads).
   - ~2 writes/user/day = `200 writes/day` (1% of 20,000 Spark free daily writes).
