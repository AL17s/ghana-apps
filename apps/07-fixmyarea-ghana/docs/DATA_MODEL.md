# Data Model — FixMyArea Ghana

Optional municipal repair cost estimates are stored in **integer pesewas** (`estimatedRepairCostPesewas >= 0`).

## Firestore Collections
1. `users/{uid}`: `{ uid, displayName, email, role ('resident'|'community_moderator'|'municipal_officer'|'admin'), assemblyCode, createdAt }`
2. `categories/{categoryId}`: `{ id, name, defaultAgencyId, severityHint, isActive }`
3. `locations/{locationId}`: `{ id, assemblyCode, assemblyName, city, areaLabel }`
4. `agencies/{agencyId}`: `{ id, name, sector, assemblyScope, isActive }`
5. `reports/{reportId}`:
   - `{ id, categoryId, locationId, assemblyCode, approximateArea, publicLandmark, title, description, reporterUid, officialStatus ('SUBMITTED'|'UNDER_REVIEW'|'ASSIGNED'|'IN_PROGRESS'|'RESOLVED'|'DUPLICATE'), assignedAgencyId, duplicateOfReportId, resolutionSummary, estimatedRepairCostPesewas, createdAt, updatedAt }`
   - Note: Zero reporter name/email/phone fields are permitted on `reports`.
6. `photo_links/{linkId}`: `{ id, reportId, uploaderUid, photoUrl ('https://...'), caption, createdAt }`
7. `support_votes/{voteId}` (`{reportId}_{uid}`): `{ id, reportId, uid, createdAt }`
8. `status_updates/{updateId}`: `{ id, reportId, previousStatus, nextStatus, actorUid, actorRoleTitle, publicNote, createdAt }`
9. `moderation_actions/{actionId}`: `{ id, actorUid, targetType ('REPORT'|'PHOTO_LINK'|'USER'), targetId, action, reason, createdAt }`
