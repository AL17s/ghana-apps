# Data Model — MarketMate GH

All monetary values are stored as integer pesewas (`is int` in `firestore.rules`, `1 GHS = 100 pesewas`).

## Firestore Collections (15 Collections)

1. `users/{uid}`: `uid`, `fullName`, `email`, `platformRole` (`'user' | 'admin'`), `activeBusinessId`, `createdAt`, `updatedAt`.
2. `businesses/{businessId}`: `id`, `ownerUid`, `name`, `businessType`, `location`, `phone`, `defaultLowStockThreshold` (`int >= 0`), `status` (`'active' | 'archived'`), `createdAt`, `updatedAt`.
3. `business_members/{memberId}` (`{businessId}_{uid}`): `id`, `businessId`, `uid`, `memberName`, `memberEmail`, `role` (`'owner' | 'manager' | 'staff'`), `active`, `addedByUid`, `createdAt`.
4. `products/{productId}`: `id`, `businessId`, `name`, `category`, `status` (`'active' | 'archived'`), `createdByUid`, `createdAt`, `updatedAt`. (**Never stores `stockOnHand`**.)
5. `product_variants/{variantId}`: `id`, `businessId`, `productId`, `sku`, `variantLabel` (e.g., `"5kg Bag"`, `"500ml Bottle"`), `sellingPricePesewas` (`int > 0`), `costPricePesewas` (`int >= 0`), `lowStockThreshold` (`int >= 0`), `status` (`'active' | 'archived'`), `createdAt`, `updatedAt`. (**Never stores `stockOnHand`**.)
6. `inventory_transactions/{invTxId}` (**APPEND-ONLY**): `id`, `businessId`, `productId`, `variantId`, `txType` (`'RESTOCK' | 'SALE_OUT' | 'ADJUSTMENT' | 'RETURN_IN'`), `quantityDelta` (`int != 0`; positive for restock/return, negative for sale_out, signed for adjustment), `reason`, `referenceSaleId`, `supplierId`, `recordedByUid`, `recordedByName`, `businessDate`, `createdAt`.
7. `sales/{saleId}` (**APPEND-ONLY**): `id`, `businessId`, `customerId` (`string | null`), `paymentMode` (`'CASH' | 'MOMO' | 'CREDIT' | 'PARTIAL_CREDIT'`), `totalPesewas` (`int > 0`), `amountPaidPesewas` (`int >= 0`), `creditAmountPesewas` (`int >= 0`), `itemCount` (`int > 0`), `recordedByUid`, `recordedByName`, `businessDate`, `createdAt`.
8. `sale_items/{saleItemId}` (**APPEND-ONLY — Immutable Price Snapshots**): `id`, `businessId`, `saleId`, `productId`, `variantId`, `productNameSnapshot`, `variantLabelSnapshot`, `quantity` (`int > 0`), `unitPriceSnapshotPesewas` (`int > 0`), `unitCostSnapshotPesewas` (`int >= 0`), `lineTotalPesewas` (`int > 0`), `createdAt`.
9. `expenses/{expenseId}` (**APPEND-ONLY**): `id`, `businessId`, `category`, `amountPesewas` (`int > 0`), `paymentMethod` (`'CASH' | 'MOMO' | 'BANK_TRANSFER'`), `description`, `recordedByUid`, `recordedByName`, `businessDate`, `createdAt`.
10. `customers/{customerId}`: `id`, `businessId`, `fullName`, `phone`, `area`, `status` (`'active' | 'archived'`), `createdByUid`, `createdAt`, `updatedAt`.
11. `customer_credit/{creditId}` (**APPEND-ONLY**): `id`, `businessId`, `customerId`, `saleId`, `entryType` (`'CREDIT' | 'CREDIT_REVERSAL'`), `amountPesewas` (`int > 0`), `dueDate` (`YYYY-MM-DD`), `note`, `recordedByUid`, `businessDate`, `createdAt`.
12. `credit_payments/{paymentId}` (**APPEND-ONLY**): `id`, `businessId`, `customerId`, `entryType` (`'PAYMENT' | 'PAYMENT_REVERSAL'`), `amountPesewas` (`int > 0`), `method` (`'CASH' | 'MOMO' | 'BANK_TRANSFER'`), `referenceNote`, `recordedByUid`, `recordedByName`, `businessDate`, `createdAt`.
13. `suppliers/{supplierId}`: `id`, `businessId`, `name`, `contactPerson`, `phone`, `marketArea`, `suppliedCategories`, `status` (`'active' | 'archived'`), `createdAt`, `updatedAt`.
14. `notifications/{notifId}`: `id`, `businessId`, `type` (`'LOW_STOCK' | 'OVERDUE_CREDIT' | 'SYSTEM'`), `title`, `message`, `read`, `createdAt`.
15. `settings/{businessId}` & `audit_logs/{logId}` & `support_tickets/{ticketId}`: Business settings (`aiAssistantEnabled: false` by default, `expenseCategories`), append-only audit logs, and isolated platform support tickets.
