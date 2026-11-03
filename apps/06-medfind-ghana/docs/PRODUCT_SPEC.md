# Product Specification — MedFind Ghana

## Purpose
MedFind Ghana helps patients, caregivers, and clinics locate participating licensed pharmacies across Ghana that recently reported a verified medicine in stock — showing clear freshness timestamps and dated indicative prices without ever giving medical advice.

## Roles
1. **Public User (`public_user`)**: Searches verified medicines & aliases, views `'in stock'` vs `'unconfirmed'` pharmacy availability, views dated indicative prices, saves medicines privately, and logs availability alert requests.
2. **Pharmacy Operator (`pharmacy_operator`)**: Verified staff linked via `pharmacy_users` who updates their pharmacy's medicine stock availability and dated indicative prices.
3. **Moderator / Administrator (`moderator`, `admin`)**: Verifies medicine catalogue entries & aliases, verifies Pharmacy Council licence records (`verification_records`), reviews stale inventory, and logs moderation actions.
