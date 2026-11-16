# ArtisanGH — Security

Rules are in `firestore.rules`. Tests: `tests/firestore.rules.test.ts` (emulator) plus `tests/artisanService.unit.test.ts` (same workflow, local).

## Threats and controls
| Threat | Control |
|---|---|
| Self-assigning moderator or administrator | `users` create allows only `customer` or `professional`. Role is not editable by the owner. |
| Professional self-verifies | Owner may only change `unverified -> pending`. Staff alone set `verified` or `suspended`. |
| Customer sets or edits a price | Quote create rejects `amountPesewas`. Only the assigned professional can move `requested -> quoted`, with a positive integer price. |
| Booking at the wrong price | Booking create reads the accepted quote and requires `agreedPesewas == quote.amountPesewas` and the same professional. |
| Professional confirms their own job | Only the customer can move `completed_by_pro -> confirmed`. |
| Fake or early reviews | Review create reads the booking: must be `confirmed`, same customer, same professional, id = booking id so only one can exist. |
| Cross-user data reading | Quotes and bookings are readable only by their customer, their professional, or staff. |
| Suspended accounts writing | Every write helper requires `status == 'active'`. |
| Audit tampering | `moderation_actions` is create-only, staff-only. |

## Known limits (Spark plan, no Cloud Functions)
- Accept-then-book is two writes. If the second fails the quote stays `accepted` and the customer can retry; the booking id is the quote id, so it can never duplicate.
- A suspended professional's existing jobs are not cancelled automatically. Staff handle them.
- Rules cannot count documents, so there is no server-side limit on how many quotes one customer may request.
- Rules in this folder were written and reviewed without running the emulator in the authoring environment. Run `npm run test:rules:11` before trusting them.
