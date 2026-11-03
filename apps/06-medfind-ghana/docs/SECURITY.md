# Security Model — MedFind Ghana

## Key Rules Enforced in `firestore.rules`
1. **Verified Catalogue & Pharmacy Membership Isolation**:
   - Only `moderator` or `admin` can create/edit `medicines`, `medicine_aliases`, `pharmacies`, `pharmacy_users`, and `verification_records`.
   - `inventory/{pharmacyId_medicineId}`, `prices/{pharmacyId_medicineId}`, and `availability_updates/{updateId}` can ONLY be written by a `moderator`/`admin` OR a `pharmacy_operator` who holds an active `pharmacy_users/{uid}_{pharmacyId}` membership (`isActive == true`), blocking cross-pharmacy tampering!
2. **Dated Integer-Pesewa Prices**:
   - `prices` and `availability_updates` enforce `indicativePricePesewas is int && indicativePricePesewas > 0` and `priceDate.matches('^\\d{4}-\\d{2}-\\d{2}$')`.
3. **Health Search Privacy (Act 843)**:
   - `saved_medicines` and `alerts` enforce `uid == request.auth.uid` on read and write — pharmacies and other users cannot inspect any patient's saved medicines or alert requests.
4. **Role Escalation Prevention**:
   - Self-created `users/{uid}` profiles must set `role == 'public_user'`.
5. **Spark Quota Estimate (100 Active Users/Day)**:
   - ~16 reads/user/day = `1,600 reads/day` (3.2% of Spark 50k limit); ~1.5 writes/user/day = `150 writes/day`.
