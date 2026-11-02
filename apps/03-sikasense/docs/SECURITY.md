# SECURITY.md — SikaSense Security & Zero-Admin-Access Privacy

## 1. Strict User-Level Financial Isolation
- Every personal financial collection (`incomes`, `expenses`, `budgets`, `savings_goals`, `bills`, `recurring_items`, `settings`) enforces `request.auth != null && resource.data.uid == request.auth.uid` on reads and `request.resource.data.uid == request.auth.uid` on writes.
- **Hard Admin Block**: `isAdmin()` is intentionally **excluded** from `incomes`, `expenses`, `budgets`, `savings_goals`, `bills`, `recurring_items`, and `settings/{uid}`. Even a platform administrator cannot read or query personal finance records.

## 2. Admin Scope
- Administrators (`users/{uid}.role == 'admin'`) can only create/update system `categories` (`isSystem == true && uid == null`), update `platform_settings/global`, and read/append `audit_logs`.
- Self-registration on `users/{uid}` forces `role == 'user'`.

## 3. Ghana Data Protection Act, 2012 (Act 843) & AI Safety
- Collects only name, email, and user-entered pesewa records; users can export their JSON archive anytime on `/privacy`.
- AI wording is off by default (`VITE_ENABLE_AI=false`) with zero API keys in client code, and insights never offer financial advice.
