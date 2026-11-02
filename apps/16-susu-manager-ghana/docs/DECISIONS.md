# Architecture & Engineering Decisions — SusuManager Ghana

## ADR-001: Strictly Non-Custodial Wording & Data Design
- **Context**: Rotating savings (`susu`) and welfare groups in Ghana require regulatory clarity: holding public deposits requires Bank of Ghana / Ghana Microfinance Institutions Network (GHAMFIN) licensing.
- **Decision**: Version 1 is strictly a non-custodial ledger. Every group creation requires `custodyDisclaimerAccepted == true`, a persistent non-custodial banner appears in the shell, and payment methods are explicitly stored and labelled as `CASH_RECORD`, `MOMO_RECORD`, and `BANK_SLIP_RECORD`.

## ADR-002: Append-Only Contributions, Payments & Payouts with Reversing Entries
- **Context**: Without Cloud Functions on the Spark plan, allowing `update` or `delete` on contribution or payout documents risks silent tampering by a treasurer or compromised device.
- **Decision**: `contributions`, `payments`, `payouts`, and `audit_logs` enforce `allow update, delete: if false` in `firestore.rules`. Corrections append a `CONTRIBUTION_REVERSAL` or `PAYOUT_REVERSAL` document referencing `reversesEntryId` and `reversalReason`. Member statements and reconciliation reports show both the original entry and the reversal.

## ADR-003: Deterministic Group Membership IDs + Roster Member Support
- **Context**: Group owners, treasurers, and smartphone-equipped members sign in via Firebase Auth (`uid`), while some market traders in the same susu group participate offline without an email account.
- **Decision**: Authenticated members use deterministic document IDs `group_members/{groupId}_{uid}` so Firestore rules verify membership and role (`owner`, `treasurer`, `member`) in 1 `get()` call. Offline roster members use `group_members/{groupId}_{rosterCode}` with `uid: null` and `role: 'member'`.

## ADR-004: Zero AI in MVP
- **Context**: Prompt 6 specifies *"No AI is required for the MVP... Do not build any AI feature for this product in the MVP. Record the future idea in ROADMAP.md only."*
- **Decision**: No AI client, prompt, or mock service is shipped in `src/`; future multilingual voice/text explanation ideas are recorded strictly in `docs/ROADMAP.md`.
