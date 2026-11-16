# FarmLink Ghana — Test Plan

| Layer | File | Command | Status when written |
|---|---|---|---|
| Domain logic | `tests/farmEngine.unit.test.ts` | `npx vitest run apps/12-farmlink-ghana` | 11 passing |
| Journey, local mode, seed consistency | `tests/farmService.unit.test.ts` | same | 6 passing |
| Security rules | `tests/firestore.rules.test.ts` | `npm run test:rules:12` | **written, not yet run** (needs the emulator and Java) |
| Type-check | | `npx tsc -p apps/12-farmlink-ghana --noEmit` | clean |
| Build | | `npm run build -w apps/12-farmlink-ghana` | passes |

Manual (phone width): search Tomatoes in Bono East and open the listing, check the market comparison shows sources and a date; as Buyer send an enquiry; as Farmer reply; as Moderator hide the listing and confirm buyers can no longer enquire.
