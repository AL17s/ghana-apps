# Product Roadmap — SusuManager Ghana

## Delivered in v1.0 MVP (Spark Plan)
- Non-custodial group setup (`ROTATING_SUSU`, `WELFARE_ASSOCIATION`, `INDIVIDUAL_COLLECTOR`).
- Role-gated group management (`owner`, `treasurer`, `member` viewer, isolated platform `admin`).
- Contribution & payout rotation schedules (`schedules`).
- Append-only `contributions`, `payments`, and `payouts` ledgers with reversing entries (`CONTRIBUTION_REVERSAL`, `PAYOUT_REVERSAL`).
- Missed contribution tracker with configurable grace period, member statements, CSV reconciliation reports, and audit trail.

## Deferred Paid / Regulated Features (v2.0+)
1. **Licensed Escrow / Custodial MoMo Collections**: Requires Bank of Ghana / GHAMFIN regulatory partnership, licensed payment aggregator (Hubtel / Paystack), and server-side webhook verification on Blaze.
2. **Automated SMS Contribution Receipts**: Deferred due to per-SMS gateway charges; v1 provides 1-tap WhatsApp/copyable text receipts with explicit non-custodial wording.
3. **Future AI Idea (Recorded per Prompt 6 — Not Built in MVP)**: Optional backend-proxied Twi / Ga / Ewe audio/text summary explaining a member's deterministic statement without ever computing balances.
