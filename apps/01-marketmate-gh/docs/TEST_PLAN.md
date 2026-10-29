# Test Plan & Spark Quota Estimate — MarketMate GH

## 1. Unit Tests (`tests/operations.unit.test.ts`)
- Derived stock calculation across `RESTOCK`, `SALE_OUT`, `ADJUSTMENT`, and `RETURN_IN`.
- Proof that editing `product_variants.sellingPricePesewas` never changes historical `sale_items` totals or historical gross profit estimates.
- Cash, MoMo, full-credit, and split partial-credit sale arithmetic (`totalPesewas == amountPaidPesewas + creditAmountPesewas`).
- Customer credit derived balances & partial debt repayments.
- Daily, weekly (7-day), and monthly report figures, gross profit estimate, and best-selling product rankings.
- GEB Business Assistant deterministic answers (zero hallucinated numbers).

## 2. Firestore Emulator Security Rules Tests (`tests/firestore.rules.test.ts`)
- Unauthenticated read & write blocked.
- Privilege escalation (`platformRole: 'admin'` self-assign or `staff` escalating own `business_members` role to `owner`) blocked.
- Cross-tenant read & write between two Ghanaian shops blocked.
- Staff blocked from editing product prices (`product_variants` update restricted to `owner` / `manager`), while allowed to record sales.
- `sale_items` with mismatched `lineTotalPesewas != quantity * unitPriceSnapshotPesewas` rejected by Firestore rules.
- Append-only protection verified (`sales` and `inventory_transactions` cannot be updated or deleted).

## 3. Spark Free-Tier Quota Estimate (100 Active Shops / Day)
- Cold dashboard/POS load with bounded queries + IndexedDB cache: ~85 reads/shop/day -> **8,500 reads/day** across 100 shops (17% of Spark 50,000 free read limit).
- Average 20 sales/day (batching 1 `sales` + 2 `sale_items` + 2 `inventory_transactions` = 5 writes) + 3 expenses + 4 credit/restock entries = ~107 writes/shop/day -> **10,700 writes/day** across 100 shops (53.5% of Spark 20,000 free write limit).
- Fits cleanly within the free Spark plan.
