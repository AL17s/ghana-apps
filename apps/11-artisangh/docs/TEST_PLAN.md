# ArtisanGH — Test Plan

| Layer | File | Command | Status when written |
|---|---|---|---|
| Domain logic | `tests/jobEngine.unit.test.ts` | `npx vitest run apps/11-artisangh` | 12 tests passing |
| Full journey, local mode | `tests/artisanService.unit.test.ts` | same | 5 tests passing |
| Security rules | `tests/firestore.rules.test.ts` | `npm run test:rules:11` | **written, not yet run** (needs the Firestore emulator and Java) |
| Type-check | | `npx tsc -p apps/11-artisangh --noEmit` | clean |
| Production build | | `npm run build -w apps/11-artisangh` | see CHANGELOG |

## Manual checks to do on a phone (360 px to 430 px)
1. Home: type "my socket is sparking" and confirm the safety message appears with no category button.
2. Customer: request two quotes for the same problem, price both as two professionals, and confirm the comparison table appears.
3. Try to review before confirming. It must be refused.
4. Switch to Moderator and approve a pending professional. The badge changes to Verified.
