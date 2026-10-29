# MVP Scope — CreditBook GH

## Included Screens & Routes
1. `/setup` — **Business Setup**: Create or configure shop name, market/town location, business category, and default credit terms.
2. `/` — **Dashboard**: Derived total outstanding credit, overdue total, collected today/this month, quick actions, and top overdue debtors.
3. `/customers` — **Customers**: Searchable customer directory with derived balance badges, credit limits, and phone contacts.
4. `/add-credit` — **Add Credit**: Record itemized or summary goods given on credit with due date (`Africa/Accra`) and duplicate-submission protection.
5. `/record-payment` — **Record Payment**: Record partial or full cash / MoMo / bank repayment against a customer's ledger.
6. `/outstanding` — **Outstanding Debts**: All customers currently owing `> GHS 0.00`, sortable by amount or due date.
7. `/overdue` — **Overdue Debts**: Customers with unpaid credit past their agreed due date, showing days overdue.
8. `/customers/:customerId` — **Customer History**: Complete immutable ledger statement (credits, payments, reversals) with running balance and reversal action.
9. `/reminders` — **Reminders**: Polite WhatsApp/SMS-ready reminder copy generator (deterministic templates + optional mock AI interface) and logged reminder history.
10. `/reports` — **Reports**: Daily and monthly credit issued vs payments collected, recovery rate, and debtor ageing breakdown.
11. `/settings` — **Settings**: Business profile, staff membership management, offline/demo data controls, and account sign-out.
12. `/admin` — **Platform Admin**: Protected route restricted to `platformRole == 'admin'` for platform support tickets, audit logs, and system announcements.
13. `/login` — **Authentication**: Email/Password & Google Sign-In (plus instant local Demo Mode switcher when offline/unconfigured).

## Explicitly Out of Scope for v1 (Spark Plan)
- Direct Mobile Money collection or payment gateway processing.
- Paid SMS gateway dispatch (users copy or open `wa.me` / `sms:` device links directly at zero platform cost).
- Cloud Functions or Firebase Storage uploads.
