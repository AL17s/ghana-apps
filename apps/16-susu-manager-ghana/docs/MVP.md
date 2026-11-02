# MVP Scope & Routes — SusuManager Ghana

## MVP Screens (11 Core Screens + Auth + Protected Admin)
1. `/create-group` — **Create Group**: Setup susu/welfare group, cycle frequency, standard contribution (GHS -> pesewas), and non-custodial acknowledgement.
2. `/` — **Group Dashboard**: Non-custodial notice, net contributions recorded, net payouts recorded, external treasurer balance to reconcile, arrears count, and quick actions.
3. `/members` — **Members**: Group roster, rotation order, role assignment (`owner`, `treasurer`, `member`), and archive toggle.
4. `/schedule` — **Contribution Schedule**: Period schedule (`2026-W42`, `2026-W43`, etc.), expected per-member pesewas, due dates, and collection progress.
5. `/record-contribution` — **Record Contribution**: Duplicate-safe form logging offline cash/MoMo/bank-slip contribution into `contributions` + `payments`, plus reversal modal.
6. `/missed` — **Missed Contributions**: Deterministic arrears tracker comparing active members against due contribution periods (respecting `gracePeriodDays`).
7. `/payouts` — **Payout Schedule**: Rotation order turns (`PAYOUT_TURN`), beneficiary status, and append-only payout recording + reversal modal.
8. `/statements` — **Member Statement**: Per-member auditable ledger showing expected periods, contributions, reversals, arrears, and payouts received.
9. `/reports` — **Reports**: Cycle reconciliation summary, channel breakdown (`CASH_RECORD`, `MOMO_RECORD`, `BANK_SLIP_RECORD`), and CSV export.
10. `/audit` — **Audit History**: Chronological append-only trail of role changes, schedule updates, contributions, payouts, and reversals.
11. `/settings` — **Settings**: Grace period days, member directory visibility, demo role switcher (offline mode), and platform support ticket submission.
12. `/login` — **Authentication**: Email/Password, Google Sign-In, and offline Ghana Susu Demo switcher.
13. `/admin` — **Platform Admin**: Support ticket queue and platform audit log (isolated from private group ledgers).
