# Data Model — UtilityWatch GH

1. `users/{uid}` — `{ uid, email, displayName, role: 'public_user' | 'community_reporter' | 'provider' | 'moderator' | 'administrator', homeLocationId?, createdAt, updatedAt }`
2. `locations/{locationId}` — `{ id, name, district, region, lat, lng, cellId }` (staff-managed)
3. `utility_reports/{reportId}` — ID `${uid}_${utilityType}_${cellId}_${bucket}`. `{ id, reporterUid, utilityType: 'electricity' | 'water' | 'mobile_network', kind: 'outage' | 'restored', locationId, areaName, cellId, note, reportedAt (ISO), status: 'active' | 'hidden' }`
4. `providers/{providerId}` — `{ id, name, utilityType, regions: string[], active }` (admin-managed)
5. `official_updates/{updateId}` — `{ id, providerId, providerName, utilityType, kind: 'planned_outage' | 'fault_acknowledged' | 'restored', areaName, cellIds: string[], message, startsAt?, expectedRestoreAt?, submittedByUid, verificationStatus: 'pending' | 'verified' | 'rejected', verifiedByUid?, publishedAt, updatedAt }`
6. `outage_clusters/{clusterKey}` — moderator review notes only: `{ clusterKey, utilityType, cellId, reviewStatus: 'reviewed' | 'false_alarm', note, reviewedByUid, reviewedAt }`
7. `moderation_actions/{actionId}` — append-only: `{ id, actorUid, actionType, targetCollection, targetId, reason, createdAt }`

Cluster key: `${utilityType}__${cellId}`.
