# Data Model — QueueGH

Any statutory/service reference fees are stored in **integer pesewas**; waiting durations are stored in **integer minutes** (`0..480`).

## Firestore Collections
1. `users/{uid}`: `{ uid, displayName, email, role, assignedInstitutionId, city, createdAt }`
2. `institutions/{institutionId}`: `{ id, name, category ('HOSPITAL'|'BANK'|'GOVERNMENT'|'UTILITY'), verifiedOperatorUid, standardFeeNotePesewas, isVerified, status ('ACTIVE'|'ARCHIVED'), createdAt }`
3. `locations/{locationId}`: `{ id, institutionId, branchName, city, neighbourhood, landmarkDirections, serviceDesks, openingHours, status ('ACTIVE'|'ARCHIVED') }`
4. `queue_reports/{reportId}`:
   - Deterministic ID: `{reporterUid}_{locationId}_{cooldownBucket}` (`cooldownBucket = floor(epochMs / 1800000)`)
   - Fields: `{ id, locationId, institutionId, reporterUid, reporterHandle, queueLevel ('LIGHT'|'MODERATE'|'BUSY'|'VERY_LONG'), observedWaitMinutes (0..480), peopleAheadEstimate (0..500), serviceDesk, isUnofficialCommunityReport: true, moderationStatus ('ACTIVE'|'FLAGGED'|'ARCHIVED'), cooldownBucket, createdAt }`
5. `historical_wait_times/{patternId}`: `{ id, locationId, dayOfWeek ('MON'..'SAT'), timeSlot ('MORNING_07_10'|'MIDDAY_10_13'|'AFTERNOON_13_16'), typicalWaitMinutes, sampleCount, updatedAt }`
6. `official_updates/{updateId}`: `{ id, locationId, institutionId, authorUid, authorTitle, statusBanner ('NORMAL_OPERATIONS'|'HIGH_DEMAND'|'SYSTEM_SLOWDOWN'|'CLOSED'), message, isOfficialInstitutionUpdate: true, activeUntil, createdAt }`
7. `favourites/{favId}`: Deterministic `{uid}_{locationId}` -> `{ id, uid, locationId, createdAt }`
8. `moderation_actions/{actionId}`: `{ id, actorUid, targetType ('REPORT'|'INSTITUTION'|'OFFICIAL_UPDATE'), targetId, action, reason, createdAt }`
