# Test Plan & Audit Verification — EventContribute

## 1. Automated Unit Tests (`tests/eventReconciliation.unit.test.ts`)
- Strict separation of `pledges` (promised) vs `contributions` (received) in integer pesewas.
- Deterministic 4-way reconciliation (`expectedTotalPesewas`, `receivedNetPesewas`, `outstandingTotalPesewas`, `remainingBalancePesewas` after expenses), including walk-in funeral *nsawa* sympathisers and partial pledge fulfilment.
- Reversing entry offsetting (`PLEDGE_REVERSAL`, `CONTRIBUTION_REVERSAL`, `EXPENSE_REVERSAL`) and double-reversal prevention.
- Respectful wording fallback verification (`eventWordingAiService.ts` with `VITE_ENABLE_AI=false`).

## 2. Automated Live Firestore Emulator Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated reads and writes rejected.
- Privilege escalation rejected (`user` -> `admin` self-promotion and `viewer` -> `treasurer` / `owner` self-promotion).
- Cross-event access rejected (Osu Church Harvest committee blocked from reading/writing Aburi Funeral event records).
- Role separation enforced: `organiser` allowed to record `pledges` & `announcements`, blocked from recording received `contributions` or `expenses`; `treasurer` allowed to record `contributions` & `expenses` and valid reversals.
- Append-only immutability (`update` and `delete` rejected on `pledges`, `contributions`, and `expenses` even by `owner`).
- Platform `admin` isolated from private event ledgers while allowed to resolve `support_tickets`.

## 3. Build & Responsive Audit
- `npm.cmd run build --workspace=apps/20-event-contribute` (`tsc -b && vite build` + PWA service worker & manifest).
