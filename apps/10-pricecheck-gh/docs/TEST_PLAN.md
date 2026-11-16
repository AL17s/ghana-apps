# Test Plan & Spark Quota Estimate — PriceCheck GH

## Automated Tests
1. **Unit Tests (`tests/priceStatsEngine.unit.test.ts`)**:
   - Computes exact integer-pesewa median, average, min, max, sample size `n`, and observed date range (`minDate` to `maxDate`).
   - Flags extreme statistical outliers (`IQR` + `[0.45x, 1.85x]` median fence when `n >= 3`), excludes outliers from headline median while keeping them visible in the breakdown, and formats single-submission (`n = 1`) warnings so a single price is never presented as "the price".
   - Computes multi-item shopping basket median/low/high totals deterministically.
2. **Firestore Security Rules Tests (`tests/firestore.rules.test.ts`)**:
   - Blocks unauthenticated price writes and cross-user PII reads on `users/{uid}`.
   - Blocks privilege escalation to `moderator`/`administrator`.
   - Blocks an unverified merchant or ordinary contributor from spoofing `sourceType: 'verified_merchant'`.
   - Blocks merchant A from editing merchant B's shop (`shops/{shopId}` cross-tenant access).

## Spark Free-Tier Read/Write Estimate (100 Daily Active Users)
- **Daily Reads**: ~3,400 reads/day (catalogue + bounded recent 50 price observations) — **6.8%** of Spark's 50,000/day free read quota.
- **Daily Writes**: ~280 writes/day (price submissions, suspicious reports, moderation logs) — **1.4%** of Spark's 20,000/day free write quota.
