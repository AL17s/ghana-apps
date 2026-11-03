# Data Model — MedFind Ghana

All monetary values are stored in **integer pesewas** (`1 GHS = 100 pesewas`).

## Collections
1. `users/{uid}`: `{ uid, displayName, email, role ('public_user'|'pharmacy_operator'|'moderator'|'admin'), city, createdAt }`
2. `medicines/{medicineId}`: `{ id, genericName, strengthForm, category, requiresPrescription, isVerified, status ('ACTIVE'|'ARCHIVED'), updatedAt }`
3. `medicine_aliases/{aliasId}`: `{ id, medicineId, aliasName, normalizedAlias, createdAt }`
4. `pharmacies/{pharmacyId}`: `{ id, name, licenceReference, city, neighbourhood, landmarkDirections, contactPhone, openingHours, isVerified, status ('ACTIVE'|'ARCHIVED'), createdAt }`
5. `pharmacy_users/{membershipId}` (`{uid}_{pharmacyId}`): `{ id, uid, pharmacyId, staffTitle, isActive, assignedAt }`
6. `inventory/{inventoryId}` (`{pharmacyId}_{medicineId}`): `{ id, pharmacyId, medicineId, reportedStatus ('IN_STOCK'|'OUT_OF_STOCK'), packUnitLabel, updatedByUid, lastReportedAt }`
7. `prices/{priceId}` (`{pharmacyId}_{medicineId}`): `{ id, pharmacyId, medicineId, indicativePricePesewas (int > 0), priceDate ('YYYY-MM-DD'), packUnitLabel, updatedByUid, updatedAt }`
8. `availability_updates/{updateId}`: Append-only audit log `{ id, pharmacyId, medicineId, reportedStatus, indicativePricePesewas, priceDate, actorUid, createdAt }`
9. `saved_medicines/{savedId}` (`{uid}_{medicineId}`): Private `{ id, uid, medicineId, createdAt }`
10. `alerts/{alertId}`: Private `{ id, uid, medicineId, preferredCity, status ('ACTIVE'|'PAUSED'), createdAt }`
11. `verification_records/{recordId}`: Moderator/admin audit log `{ id, actorUid, targetType ('MEDICINE'|'PHARMACY'|'INVENTORY'), targetId, action, notes, createdAt }`
