# MVP Scope & Routes — EventContribute

## MVP Screens (11 Core Screens + Auth + Protected Admin)
1. `/create-event` — **Create Event**: Setup funeral, church harvest, wedding, alumni, or community event with expected levy and budget.
2. `/` — **Event Dashboard**: Live 4-way reconciliation cards (`Expected`, `Received`, `Outstanding`, `Remaining Balance` after expenses), pinned announcements, and recent activity.
3. `/members` — **Members**: Family/church/year-group roster, expected levy per member, and committee `organisers` role assignment.
4. `/pledges` — **Pledges (Promised)**: Append-only promised pledge ledger + reversal modal (strictly separate from received money).
5. `/contributions` — **Contributions (Received)**: Append-only received *nsawa*/harvest ledger for members and walk-in sympathisers + appreciation note copy + reversal modal.
6. `/payments` — **Payments**: Unified inbound contribution & outbound vendor disbursement reference log (`MOMO`, `CASH_TABLE`, `BANK_TRANSFER`).
7. `/outstanding` — **Outstanding Contributions**: Respectful follow-up list showing unfulfilled member levies and open pledges with gentle reminder copy.
8. `/expenses` — **Expenses**: Append-only canopy, refreshment, printing, and venue expense ledger + reversal modal.
9. `/announcements` — **Announcements**: Dignified programme updates, dress code notices, and thanksgiving dates.
10. `/reports` — **Reports**: Published committee reconciliation snapshots, CSV export, and audit history view.
11. `/settings` — **Settings**: Donor visibility toggle, optional wording assistant toggle, demo role switcher, and platform support form.
12. `/login` — **Authentication**: Email/Password, Google Sign-In, and Ghana Event Demo switcher.
13. `/admin` — **Platform Admin**: Support queue and platform audit history (isolated from private event ledgers).
