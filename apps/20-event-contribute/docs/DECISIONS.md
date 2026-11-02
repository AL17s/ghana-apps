# Architecture & Engineering Decisions — EventContribute

## ADR-001: Separate Append-Only `pledges`, `contributions`, `payments`, and `expenses`
- **Context**: At Ghanaian funerals, church harvests, and alumni fundraisers, committees often mix promised pledges with actual cash/MoMo received, causing painful post-event disputes.
- **Decision**: Store `pledges` (promised), `contributions` (received), `payments` (inbound/outbound cash & MoMo reference log), and `expenses` (vendor disbursements) as four distinct append-only collections (`allow update, delete: if false`). Corrections use reversing entries (`PLEDGE_REVERSAL`, `CONTRIBUTION_REVERSAL`, `EXPENSE_REVERSAL`).

## ADR-002: Deterministic 4-Way Reconciliation Engine
- **Context**: Prompt 7 requires the dashboard to always reconcile expected, received, outstanding, and remaining amounts.
- **Decision**: `computeEventReconciliation()` in `src/domain/eventReconciliation.ts` computes per-member commitment `max(expectedLevy, netPledged)`, unfulfilled `outstanding`, walk-in sympathiser *nsawa* contributions, net `expenses`, and `remainingBalancePesewas = receivedNetPesewas - expensesNetPesewas`.

## ADR-003: Distinct Committee Roles (`owner`, `treasurer`, `organiser`, `viewer`, `admin`)
- **Context**: Funeral and church committees split duties between protocol/announcements (`organiser`), cash/MoMo table (`treasurer`), family/parish head (`owner`), and general family/congregation (`viewer`).
- **Decision**: `event_members/{eventId}_{uid}` and `organisers/{eventId}_{uid}` enforce distinct permissions in `firestore.rules`:
  - `owner`: full event, member/organiser role, financial, announcement, and settings control.
  - `treasurer`: pledges, contributions, payments, expenses, reversals, announcements, and published reports.
  - `organiser`: roster additions, pledges, and announcements (cannot record received cash/MoMo or expenses).
  - `viewer`: read-only access within the event.
  - `admin` (platform administrator): `support_tickets` and platform `audit_logs` only — isolated from private family/church events.

## ADR-004: Safe Optional AI Wording Service on Spark Plan
- **Decision**: `eventWordingAiService.ts` defaults to `VITE_ENABLE_AI=false` and uses respectful Ghanaian English/Akan courteous phrasing (*"Medaase paa"*, *"Gentle reminder ahead of the thanksgiving service"*). No Gemini API key is ever bundled in frontend code.
