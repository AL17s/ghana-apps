# Test Plan & Audit Verification — SusuManager Ghana

## 1. Automated Unit Tests (`tests/susuLedger.unit.test.ts`)
- Net contribution calculation (`CONTRIBUTION` minus `CONTRIBUTION_REVERSAL`) and safeguard against double-reversing an entry.
- Missed contribution / arrears computation across due `CONTRIBUTION_PERIOD` schedules with `gracePeriodDays`.
- Pot cash-book reconciliation (`netContributionsPesewas - netPayoutsPesewas = externalTreasurerBalancePesewas`).
- Member statement generation (expected vs paid vs arrears vs payouts received).

## 2. Automated Live Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated reads and writes rejected.
- Privilege escalation rejected (`user` -> `admin` self-promotion, and `member` viewer attempting to self-promote to `treasurer` or `owner`).
- Cross-tenant group access rejected (Group B owner blocked from reading/writing Group A contributions or members).
- Member viewer blocked from recording contributions or payouts, while Treasurer is allowed to append contributions/payouts and blocked from changing group roles.
- Append-only enforcement (`update` and `delete` blocked on `contributions` and `payouts` even by `owner`; valid `CONTRIBUTION_REVERSAL` with `reversesEntryId` + `reversalReason` allowed).
- Platform `admin` isolated from private group ledgers while allowed to resolve `support_tickets`.

## 3. Build & Responsive Audit
- `npm.cmd run build --workspace=apps/16-susu-manager-ghana` (`tsc -b && vite build` + PWA service worker & manifest).
- All 13 routes verified for mobile (`360px–430px`) touch targets (`>= 44px`), non-custodial copy, and zero horizontal overflow.
