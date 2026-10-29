# Product Specification — CreditBook GH

## Vision
**CreditBook GH** replaces paper exercise books ("kaata" / credit notebooks) used by Ghanaian provision shops, cold stores, kenkey/waakye vendors, pharmacies, spare-parts dealers, and fabric traders who sell goods or services to trusted customers on credit.

## Target Users & Roles
1. **Business Owner (`owner`)**: Sets up the business, manages staff access, adds customers, records credit & payments, posts reversing entries for mistakes, sends polite payment reminders, and reviews daily/monthly debt reports.
2. **Business Staff (`staff`)**: Records approved customer credit transactions and payments, views outstanding/overdue debts, and logs reminder follow-ups within their assigned business only.
3. **Platform Administrator (`admin`)**: Manages platform-wide support tickets, abuse flags, and non-private platform settings without reading private customer debt ledgers across businesses.

## Core Product Rules
- **Append-Only Ledger**: Every credit sale and every payment is permanent. Corrections require a linked reversing entry (`CREDIT_REVERSAL` or `PAYMENT_REVERSAL`) with an explicit reason.
- **Derived Balances**: Remaining debt per customer and across the shop is always derived from the ledger entries in integer pesewas.
- **Strict Tenant Isolation**: One shop can never view or mutate another shop's customers or transactions.
