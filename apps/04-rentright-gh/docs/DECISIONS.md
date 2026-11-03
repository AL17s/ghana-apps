# Architectural & Product Decisions — RentRight GH

## ADR-01: Spark-Only Architecture & Zero Custody
- **Decision**: Use Firebase Auth (Email/Password + Google) and Cloud Firestore on the free Spark tier, with deterministic local seed fallback when `.env.local` is unconfigured.
- **Rationale**: Zero recurring infrastructure cost; RentRight GH is a shared record-keeping ledger for landlords, tenants, and property managers, not an escrow or rent collection gateway.

## ADR-02: Deterministic Rent Coverage Formula from Dated Payment Records
- **Decision**: Compute rent coverage strictly from `tenancy.startDate` (`YYYY-MM-DD`), `agreedMonthlyRentPesewas` (integer > 0), and chronologically sorted `rent_payments` (`amountPesewas` integer > 0, `paymentDate` `YYYY-MM-DD`):
  - $\text{totalPaidPesewas} = \sum \text{payment.amountPesewas}$
  - $\text{fullMonthsCovered} = \lfloor \text{totalPaidPesewas} / \text{agreedMonthlyRentPesewas} \rfloor$
  - $\text{remainderPesewas} = \text{totalPaidPesewas} \bmod \text{agreedMonthlyRentPesewas}$
  - $\text{proRataDaysCovered} = \lfloor (\text{remainderPesewas} \times 30) / \text{agreedMonthlyRentPesewas} \rfloor$
  - `coverageEndDate` = UTC-safe calendar addition of `fullMonthsCovered` months plus `proRataDaysCovered` days minus `1` inclusive final day (so a 12-month advance starting `2026-01-01` covers inclusively through `2026-12-31`, with next rent due `2027-01-01`).
- **Trade-off**: Using a deterministic 30-day pro-rata convention for partial-month remainders ensures identical results across devices and timezones without floating-point drift.

## ADR-03: Strict Tri-Party Isolation on Private Tenancies
- **Decision**: Denormalize `landlordUid`, `tenantUid`, and `managerUid` (nullable string or `""`) onto every `tenancies`, `rent_payments`, `maintenance_requests`, and `rent_reminders` document so `firestore.rules` can enforce participant-only reads/writes in zero extra `get()` calls where possible, and block `admin`/`moderator` from snooping private tenancy ledgers.
- **Trade-off**: Denormalizing participant UIDs onto child records requires rule checks on creation (`get()` against parent `tenancies/{tenancyId}`) so a client cannot spoof participant UIDs on a payment or maintenance ticket.

## ADR-04: Optional Agreement Summary AI Interface (Off by Default)
- **Decision**: Keep `VITE_ENABLE_AI=false` by default behind `agreementSummaryAiService.ts` with a deterministic structured summary fallback and mandatory *"Informational summary only — NOT legal advice"* disclaimer. Never commit frontend API keys.
