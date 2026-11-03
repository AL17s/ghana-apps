# Security Model — GovGuide GH

## Core Security Invariants (`firestore.rules`)
1. **Verified-Only Publication Gate**:
   - Public visitors can read `services/{serviceId}` **only** when `resource.data.isPublished == true && resource.data.verificationStatus == 'VERIFIED'`.
   - Unverified drafts (`isPublished == false`) are readable only by `editor`, `content_reviewer`, and `admin`.
   - Setting `isPublished == true` requires `role in ['content_reviewer', 'admin']`, `verificationStatus == 'VERIFIED'`, `sourceCitation.size() >= 5`, and valid `lastVerifiedDate` (`YYYY-MM-DD`).
2. **Integer-Pesewa Fee Integrity**:
   - `service_fees/{feeId}` enforces `feePesewas is int && feePesewas >= 0` and `isFeeVerified is bool`.
3. **Private Citizen Checklists**:
   - `saved_checklists/{uid_serviceId}` is strictly isolated to `uid == request.auth.uid`.
4. **Role Escalation Prevention**:
   - Self-created `users/{uid}` profiles must set `role == 'citizen'`.
5. **Spark Quota Estimate (100 Active Users/Day)**:
   - ~12 reads/user/day = `1,200 reads/day` (2.4% of Spark 50k limit); ~1 write/user/day = `100 writes/day`.
