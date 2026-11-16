# FarmLink Ghana — Security

Rules: `firestore.rules`. Tests: `tests/firestore.rules.test.ts` (emulator) and `tests/farmService.unit.test.ts` (same workflow, local).

| Threat | Control |
|---|---|
| Self-assigning staff role | Sign-up allows only farmer or buyer. Owner cannot change role |
| Farmer self-verifies | Owner may only move unverified to pending. Staff set verified or suspended |
| Selling as someone else | Listing `farmerId` must equal the signed-in uid and cannot be changed |
| Fake or invented prices | Market prices: staff only, active source required, append-only, no edits or deletes |
| Fractional or zero prices | `pricePesewas`, `askingPesewasPerUnit`, `quantity` must be positive integers |
| Reopening a sold or hidden listing | Farmer table excludes sold and hidden. Staff cannot touch sold |
| Enquiries on dead listings | Create reads the listing: must be active, farmer matches, farmer not suspended |
| Reading other people's enquiries | Only the buyer, that farmer, or staff |
| Staff reading farm records | Not allowed by rule |
| Suspended accounts writing | All write helpers require `status == 'active'` |

## Known limits (Spark plan, no Cloud Functions)
- Stale listings are expired by a staff action, not on a timer.
- Rules cannot count documents, so there is no server-side limit on enquiries per buyer.
- The rules were written and reviewed without running the emulator in the authoring environment. Run `npm run test:rules:12` before trusting them.
