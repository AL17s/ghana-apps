# PRODUCT_SPEC.md — SikaSense

## 1. Overview
**SikaSense** is a strictly private, mobile-first Ghana personal finance PWA helping individuals record GHS income and expenses, set monthly category budgets, track savings goals, manage utility/household bills, and understand spending patterns.

## 2. Roles
1. **Individual User (`user`)**: Full private access to own `incomes`, `expenses`, custom `categories`, `budgets`, `savings_goals`, `bills`, `recurring_items`, and `settings`.
2. **Platform Administrator (`admin`)**: Manages system-wide default Ghana spending `categories` (`isSystem == true`), non-private `platform_settings`, and admin `audit_logs`. Blocked by Firestore rules from reading any user's personal finance documents.

## 3. Core Capabilities
- Record salary, MoMo side income, business profit, and remittances in integer pesewas.
- Record daily Ghana expenses (Trotro & Fuel, Chop Money & Market, ECG Prepaid, GWCL Water, Data Bundles, Rent Advance Reserve, NHIS & Pharmacy, Family/Church Nsawa).
- Monthly category budgets with deterministic remaining budget and overspend warnings.
- Savings goals (e.g., *2-Year Rent Advance Fund*, *Emergency Susu Reserve*) with deposit history.
- Bills & recurring items tracker + descriptive monthly pattern insights.
