# Product Specification — SusuManager Ghana

## Vision
Transparent, dispute-free record keeping for Ghanaian rotating savings (`merry-go-round` susu), market trader susu collectors, church/alumni welfare associations, and workplace contribution clubs — **without ever holding or moving members' money**.

## User Roles
1. **Group Owner (`owner`)**: Creates the susu group, manages members and treasurer roles, sets contribution/payout schedules, records contributions/payouts and reversals, and manages group settings.
2. **Treasurer (`treasurer`)**: Manages schedules, records offline contributions, payment references, payouts, and reversing entries, and generates reconciliation reports. Cannot alter group ownership or member roles.
3. **Member Viewer (`member`)**: Read-only access to the group's dashboard, member roster, contribution schedule, missed contributions, payout rotation, member statements, reconciliation reports, and audit history.
4. **Platform Administrator (`admin`)**: Handles platform support tickets and system audit review without read access to private susu group ledgers.

## Core Capabilities
- Group creation with explicit non-custodial acknowledgement (`DAILY`, `WEEKLY`, `MONTHLY` cycles).
- Member roster with rotation slot order and optional linked Firebase user UID.
- Scheduled contribution periods (`CONTRIBUTION_PERIOD`) and rotating payout turns (`PAYOUT_TURN`).
- Append-only contribution recording + payment reference log + reversing corrections.
- Automatic missed-contribution / arrears calculation (accounting for group grace period days).
- Append-only payout recording + reversing corrections + pot cash-book reconciliation (`Net Contributions Recorded - Net Payouts Recorded = Expected Treasurer Balance Externally Held`).
