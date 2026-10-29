# AGENTS.md — Permanent Engineering & Product Rules (MarketMate GH)

These rules apply permanently across every prompt and iteration of **MarketMate GH**.

## 1. Ghana Context
- **Currency & Timezone**: Display amounts as `GHS` (`GHS 0.00`), operate in `Africa/Accra` (`GMT`, UTC+0), and use authentic Ghanaian names, markets, products, and phone numbers (`024`, `054`, `055`, `020`, `050`, `027`) — e.g., Makola Market, Kaneshie, Kumasi Kejetia, Osu, Takoradi Market Circle, Tamale Central. **Zero lorem ipsum.**
- **Device & Network Reality**: Mobile-first (`360px`–`430px` mid-range Android phones) with responsive tablet/desktop layouts, offline resilience, touch targets `>= 44px`, and zero horizontal overflow.

## 2. Money & Deterministic Calculations
- **Integer Pesewas Only**: Store all prices, costs, line totals, sale totals, expenses, and credit entries as integer pesewas (`1 GHS = 100 pesewas`). Format as `GHS` strictly for display.
- **Deterministic Code Only**: All stock derivations, sale totals, gross profit estimates, credit balances, and reports must be calculated by unit-tested TypeScript functions — **never AI**.

## 3. Security & Spark Free-Tier Discipline
- **Free Tier Only**: Git, Firebase Authentication (Email/Password & Google Sign-In; **never SMS/Phone auth**), and Cloud Firestore on the Spark free plan. No Cloud Functions, Cloud Storage, Blaze billing, or paid APIs.
- **Zero Secrets in Git**: Commit `.env.example` only. Never place Gemini or service keys in frontend code.
- **Least Privilege**: Enforce `owner`, `manager`, `staff`, and platform `admin` boundaries in both UI and `firestore.rules`. Never trust totals, stock counts, balances, or roles sent blindly by the browser.

## 4. Privacy (Ghana Data Protection Act, 2012 — Act 843)
- Collect minimum personal data for customers, suppliers, and staff. Isolate each business's operational data strictly from other businesses.

## 5. MarketMate GH Specific Product Rules (NON-NEGOTIABLE)
1. **Derived Stock Only**: Stock on hand for every product/variant **must be derived from `inventory_transactions`** (`RESTOCK`, `SALE_OUT`, `ADJUSTMENT`, `RETURN_IN`), **never overwritten** as a mutable stock number on `products` or `product_variants`.
2. **Immutable Price Snapshots on Sales**: Sale totals are computed from `sale_items` using `unitPriceSnapshotPesewas` and `unitCostSnapshotPesewas` captured at sale time, so **later product price or cost edits never change historical sales or historical gross profit**.
3. **Derived Credit Balances**: Customer credit balances are derived from `customer_credit` and `credit_payments` ledger entries, never overwritten directly.

## 6. Process
- Run unit tests, Firestore Emulator rules tests, and production PWA builds before completing tasks. Update `docs/` and `docs/CHANGELOG.md` honestly and make atomic commits.
