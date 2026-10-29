# MVP Scope — MarketMate GH

## Screens & Routes (All 18 Required MVP Screens)
1. `/login` — **Login**: Email/Password, Google Sign-In, and offline Ghana Demo Role Switcher.
2. `/onboarding` — **Onboarding**: Guided walkthrough of derived stock, price-snapshot sales, and Credit Book workflows for Ghanaian traders.
3. `/business-setup` — **Business Setup**: Configure shop name, business type, market/town location, contact phone, and low-stock default threshold.
4. `/` — **Dashboard**: Today's sales, expenses, gross profit estimate, low-stock alerts, credit owed, and optional GEB Business Assistant Q&A card.
5. `/products` — **Products**: Product & variant catalogue, category filters, selling/cost price edits (affecting future sales only), and derived stock badges.
6. `/add-sale` — **Add Sale**: Multi-item POS cart capturing immutable price/cost snapshots, supporting Cash, MoMo, Full Credit, or Split Cash+Credit sales.
7. `/sales-history` — **Sales History**: Chronological sales receipts with snapshot line items and payment method filter.
8. `/add-expense` — **Add Expense**: Record shop expenses (`Rent`, `ECG Prepaid Power`, `Transport / Trotro / Aboboyaa`, `Packaging`, `Wages`, `Restock Delivery`).
9. `/expenses` — **Expenses**: Filterable expense ledger and category breakdown.
10. `/inventory` — **Inventory**: Derived stock quantities per variant, restock entry, damaged/counted stock adjustments with mandatory audit reason, and full `inventory_transactions` log.
11. `/customers` — **Customers**: Customer directory with contact info and derived credit balances.
12. `/credit-book` — **Credit Book**: Credit sales ledger, overdue flags, and partial repayment quick actions.
13. `/customer-payments` — **Customer Payment History**: Complete chronological log of partial and full debt repayments (`credit_payments`) plus record-payment form.
14. `/suppliers` — **Suppliers**: Wholesale supplier directory (Makola, Abossey Okai, Tema Harbour, Kumasi Central) with restock notes.
15. `/reports` — **Reports**: Daily, Weekly (7-day), and Monthly revenue, expenses, gross profit estimate, and best-selling products ranking.
16. `/notifications` — **Notifications**: Low-stock alerts, overdue customer credit alerts, and operational notices.
17. `/settings` — **Settings**: Staff role management (`owner`, `manager`, `staff`), GEB Assistant toggle (off by default), and account controls.
18. `/admin` — **Admin & Moderation**: Business Owner/Admin governance console (category/product archive review, stock adjustment audit log, staff role audit) + Platform Admin support queue.
