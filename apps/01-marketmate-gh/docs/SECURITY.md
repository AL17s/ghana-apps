# Security Architecture — MarketMate GH

## 1. Role Hierarchy & Tenant Isolation
- Deterministic membership document `business_members/{businessId}_{uid}` enforces tenant isolation across all 15 collections.
- **Owner (`owner`)**: Full business configuration, staff role assignment, product/category/supplier archive actions, stock adjustments, and business audit logs.
- **Manager (`manager`)**: Can add/update products, variants, suppliers, restocks, stock adjustments, sales, expenses, and customer credit entries; cannot alter owner role or business ownership.
- **Staff (`staff`)**: Can record sales (`sales`, `sale_items`, `SALE_OUT` `inventory_transactions`), expenses, customers, credit sales, and customer repayments; cannot alter product catalogue pricing, staff roles, or business settings.
- **Platform Administrator (`admin`)**: Restricted to platform `support_tickets` and platform-scoped `audit_logs` — blocked from reading private merchant sales, inventory, or customer credit records.

## 2. Derived Stock & Price Snapshot Integrity
- `products` and `product_variants` rules forbid any `stockOnHand` field (`hasOnlyAllowedFields`). Stock is strictly derived from append-only `inventory_transactions`.
- `sale_items` require `lineTotalPesewas == quantity * unitPriceSnapshotPesewas` right inside `firestore.rules`!
- `sales` require `totalPesewas == amountPaidPesewas + creditAmountPesewas` right inside `firestore.rules`!
- `inventory_transactions`, `sales`, `sale_items`, `expenses`, `customer_credit`, `credit_payments`, and `audit_logs` enforce `allow update, delete: if false;`.
