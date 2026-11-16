# ArtisanGH — Data Model

All money is integer pesewas. All dates are ISO-8601 strings.

| Collection | Doc id | Notes |
|---|---|---|
| `users` | uid | role is `customer` or `professional` at sign-up. Staff roles are set outside the app. |
| `service_categories` | `cat-*` | public read, administrator write |
| `professionals` | owner uid | public read. Owner edits profile. `verificationStatus` is staff-controlled |
| `verification_records` | professional uid | id *type* and note only. Never an ID number |
| `quotes` | random | `requested -> quoted -> accepted / declined`. No price at creation |
| `bookings` | quote id | one booking per accepted quote. `booked -> in_progress -> completed_by_pro -> confirmed`, or `cancelled` |
| `reviews` | booking id | one per job, created only after `confirmed` |
| `complaints` | random | open -> resolved / dismissed |
| `moderation_actions` | random | append-only audit log |

## Derived, never stored
Average rating, review count and quote comparison are computed from the documents above. No client-written aggregates.
