# Architectural & Product Decisions — MarketMate GH

## 1. Architecture Plan
- **Frontend**: React 19 + TypeScript + Vite 6 + `vite-plugin-pwa`, mobile-first (`360px`–`430px`) with bottom bar navigation + full screen drawer on mobile and left rail on desktop.
- **Data Layer**: `src/services/marketmateService.ts` encapsulates both Firebase Spark (Modular Auth + Firestore with local IndexedDB cache) and Local Demo Mode (`localStorage` seeded with a realistic Makola/Osu merchant shop).
- **Pure Domain Engine (`src/domain/operations.ts`)**:
  - `deriveStockByVariant(inventoryTransactions)` — sums signed integer `quantityDelta` per product/variant from `inventory_transactions`.
  - `computeSaleTotalsFromItems(lineItems)` — computes exact integer pesewa totals from `quantity * unitPriceSnapshotPesewas` and gross profit from `quantity * (unitPriceSnapshotPesewas - unitCostSnapshotPesewas)`.
  - `deriveCustomerCreditBalances(customers, creditEntries, creditPayments)` — derives outstanding debt per customer.
  - `computeBusinessPeriodReport(...)` — computes daily, weekly (7-day Accra window), and monthly revenue, expenses, gross profit estimate, net operating cashflow, and best-selling products.

## 2. Spark-Plan Trade-offs (Without Cloud Functions)
1. **Atomic Multi-Document Writes (`writeBatch`)**: Recording a sale writes `sales/{saleId}`, `sale_items/{itemId}`, `inventory_transactions/{invId}` (`SALE_OUT`), and (when payment mode is `CREDIT` or `PARTIAL_CREDIT`) `customer_credit/{credId}` atomically in one Firestore `writeBatch`.
2. **Rules Validation**: `firestore.rules` block any `stockOnHand` field on `products` / `product_variants`, make `inventory_transactions`, `sales`, `sale_items`, `customer_credit`, `credit_payments`, and `audit_logs` append-only (`allow update, delete: if false;` except archive status where documented), and verify tenant membership via deterministic `business_members/{businessId}_{uid}`.
3. **GEB Business Assistant**: Implemented via `src/services/gebAssistantService.ts` reading pre-computed deterministic metrics (`todaySalesPesewas`, `topDebtor`, `bestSeller`, `lowStockItems`). Off by default (`VITE_ENABLE_AI=false`) with deterministic non-AI answer engine + labelled mock Gemini interface so zero secrets ever enter browser bundles.
