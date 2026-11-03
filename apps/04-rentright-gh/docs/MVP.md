# MVP Scope — RentRight GH

## Included Screens & Routes (13 Routes)
1. `/` — **Overview Dashboard**: Non-legal-advice banner, active tenancy coverage summary, upcoming expiry countdown, recent dated payments, and open maintenance count.
2. `/properties` — **Properties Directory**: Portfolio properties for landlords/managers plus moderated public rental listings across Accra, Tema, Kumasi, and Takoradi.
3. `/tenancies` — **Tenancies & New Tenancy Form**: View private tenancies for the signed-in landlord/tenant/manager and create new tenancy records.
4. `/tenancies/:id` — **Tenancy Detail & Coverage Timeline**: Computed `coverageEndDate`, next rent due date, Act 220 informational advance check, payment history, and deterministic informational agreement summary.
5. `/payments` — **Rent Payment Ledger**: Chronological dated receipts in `GHS` (integer pesewas) with counterparty verification toggle.
6. `/payments/new` — **Record Dated Rent Payment**: Log MoMo/Bank/Cash receipt with duplicate submission protection.
7. `/maintenance` — **Maintenance Requests Board**: Filter by status (`OPEN`, `ACKNOWLEDGED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`) and advance workflow status with audit history.
8. `/maintenance/new` — **New Maintenance Request**: Report plumbing, electrical, roofing, or security issues with optional external photo reference link.
9. `/reminders` — **Rent Expiry Reminders**: Computed 90/60/30-day renewal checkpoints and custom reminder acknowledgements.
10. `/guides` — **Ghana Rent Informational Guides**: Civic checklists (Rent Control overview, joint meter reading, move-in inspection) — explicitly marked not legal advice.
11. `/admin` — **Admin & Moderation Console**: Public listing review and informational guide publishing with audit logs (zero access to private tenancies).
12. `/settings` — **Settings, Demo Role Switcher & Privacy**: Switch between Landlord, Tenant, Property Manager, Unrelated User, and Admin in demo mode to verify strict isolation.
13. `/auth` — **Authentication**: Email/Password and Google Sign-In.
