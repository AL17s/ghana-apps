# Product Specification — RentRight GH

## Vision
RentRight GH gives Ghanaian tenants, landlords, and property managers a transparent, shared digital record of tenancies, multi-month rent advances, dated payment receipts, maintenance workflows, and rent expiry reminders — reducing disputes over when rent advance runs out.

## Target Users & Roles
1. **Tenant (`tenant`)**: Views active tenancy terms, verifies dated rent payments, sees exact computed coverage end date & countdown, submits maintenance requests, and acknowledges renewal reminders.
2. **Landlord (`landlord`)**: Manages properties, creates tenancies, logs dated rent receipts (MoMo, bank transfer, cash), updates maintenance request statuses, and tracks upcoming tenancy renewals.
3. **Property Manager (`property_manager`)**: Co-manages designated properties, tenancies, payments, and maintenance tickets alongside the landlord and tenant.
4. **Moderator / Administrator (`moderator`, `admin`)**: Moderates public property directory listings and maintains civic informational guides. Strictly blocked from viewing private `tenancies`, `rent_payments`, `maintenance_requests`, and `rent_reminders`.

## Mandatory Safeguards
- **Informational Only — Not Legal Advice**: Prominent disclaimers across the app clarify that RentRight GH provides record-keeping and general civic references (such as Ghana's Rent Act, 1963 (Act 220)), not legal representation or binding legal advice.
- **Tri-Party Privacy**: Only `landlordUid`, `tenantUid`, and `managerUid` on a tenancy can view or interact with its records.
- **Derived Rent Coverage**: Coverage dates and days remaining are always derived from dated `rent_payments` in integer pesewas.
