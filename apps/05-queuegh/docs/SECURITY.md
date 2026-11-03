# Security Model — QueueGH

## Key Rules Enforced in `firestore.rules`
1. **Unofficial Community Labelling & Cooldown Enforcement**:
   - `queue_reports/{reportId}` requires `request.resource.data.isUnofficialCommunityReport == true`, `reporterUid == request.auth.uid`, integer `observedWaitMinutes` in `0..480`, and deterministic `reportId == request.auth.uid + '_' + request.resource.data.locationId + '_' + string(request.resource.data.cooldownBucket)`.
   - Reports cannot be overwritten by ordinary users once submitted (`allow update` restricted strictly to `moderator` / `admin` updating `moderationStatus`), blocking spam and retroactive tampering.
2. **Privilege Escalation Prevention**:
   - Self-created `users/{uid}` profiles can only choose `'public_user'` or `'community_reporter'`. Assigning `'institution_operator'`, `'moderator'`, or `'admin'` requires an existing `admin`.
3. **Verified Institution Updates**:
   - `official_updates/{updateId}` can only be created/updated by `moderator`, `admin`, or an `institution_operator` whose `users/{uid}.assignedInstitutionId == request.resource.data.institutionId`.
4. **Private Favourites & Append-Only Audit Log**:
   - `favourites/{favId}` is strictly isolated to `uid == request.auth.uid`.
   - `moderation_actions/{actionId}` is readable/appendable only by `moderator`/`admin` (`update, delete: if false`).
5. **Spark Quota Estimate (100 Active Users/Day)**:
   - ~18 reads/user/day = `1,800 reads/day` (3.6% of 50,000 Spark daily reads).
   - ~2 writes/user/day = `200 writes/day` (1.0% of 20,000 Spark daily writes).
