# Security Model — FixMyArea Ghana

## Core Security Invariants (`firestore.rules`)
1. **Official Status Locked to Municipal & Moderator Roles**:
   - Residents (`role == 'resident'`) can create `reports` ONLY with `officialStatus == 'SUBMITTED'`, `assignedAgencyId == ''`, `resolutionSummary == ''`, and `estimatedRepairCostPesewas == 0`.
   - Residents CANNOT update `reports` or create `status_updates`.
   - Only `community_moderator`, `municipal_officer`, and `admin` may update `reports` (`officialStatus`, `assignedAgencyId`, `resolutionSummary`, `duplicateOfReportId`, `estimatedRepairCostPesewas`, `updatedAt`) or append `status_updates`.
2. **Reporter Privacy (Act 843)**:
   - `users/{uid}` is readable only by `isOwner(uid)` or `community_moderator`/`municipal_officer`/`admin`.
   - `reports` schema strictly forbids `reporterName`, `reporterEmail`, or `reporterPhone` fields (`hasOnlyAllowedFields`).
3. **Photo Links Only (`https://`)**:
   - `photo_links` validates `photoUrl.matches('^https://.+')` and bounded length (`<= 500` chars).
4. **One Vote Per User Per Report**:
   - `support_votes/{voteId}` requires `voteId == request.resource.data.reportId + '_' + request.auth.uid`.
5. **Spark Quota Estimate (100 Active Users/Day)**:
   - ~15 reads/user/day = `1,500 reads/day` (3% of Spark 50k limit); ~2 writes/user/day = `200 writes/day`.
