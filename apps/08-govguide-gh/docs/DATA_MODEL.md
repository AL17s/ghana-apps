# Data Model — GovGuide GH

Verified statutory fees are stored in **integer pesewas** (`feePesewas >= 0`).

## Collections
1. `users/{uid}`: `{ uid, displayName, email, role ('citizen'|'editor'|'content_reviewer'|'admin'), city, createdAt }`
2. `services/{serviceId}`:
   - `{ id, title, agencyName, category, summary, requirements (string[]), steps (string[]), officialPortalUrl, sourceCitation, lastVerifiedDate ('YYYY-MM-DD' or ''), verificationStatus ('VERIFIED'|'NOT_YET_VERIFIED'), isPublished (bool), updatedAt }`
3. `service_fees/{feeId}`:
   - `{ id, serviceId, tierLabel, feePesewas (int >= 0), isFeeVerified (bool), processingTimeline, lastVerifiedDate, sourceCitation }`
4. `service_offices/{officeId}`:
   - `{ id, serviceId, officeName, city, region, landmarkDirections, openingHours, isOfficeVerified (bool), lastVerifiedDate }`
5. `saved_checklists/{checklistId}` (`{uid}_{serviceId}`):
   - `{ id, uid, serviceId, completedItems (string[]), updatedAt }`
6. `change_suggestions/{suggestionId}`:
   - `{ id, serviceId, submitterUid, note, officialReferenceUrl, status ('OPEN'|'REVIEWED'|'ARCHIVED'), createdAt }`
7. `verification_logs/{logId}`:
   - `{ id, actorUid, serviceId, action, sourceCitation, verifiedDate, createdAt }`
