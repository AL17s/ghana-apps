# Security Architecture — CreditBook GH

## 1. Authentication & Sessions
- Uses Firebase Authentication with **Email/Password** and **Google Sign-In** only (SMS/Phone auth is disabled to avoid per-SMS costs on Spark).
- Persistent browser sessions via Firebase Auth default local persistence.

## 2. Role & Tenant Isolation Model
- **Tenant Membership Key**: Every membership document in `business_members` uses deterministic ID `{businessId}_{uid}`.
- Firestore Security Rules verify membership using `exists(/databases/$(database)/documents/business_members/$(businessId + '_' + request.auth.uid))` and inspect `get(...).data.role` and `get(...).data.active == true`.
- **Strict Tenant Isolation**: Even `platformRole == 'admin'` is **not** granted blanket read access to `customers`, `credit_transactions`, `payments`, or `reminders` of private businesses. Platform admins only access `support_tickets`, `platform_settings`, and platform-scoped `audit_logs`.

## 3. Append-Only & Data Integrity Enforcement (No Cloud Functions)
- `credit_transactions/{txId}`: `allow create` only for active `owner` or `staff` of `request.resource.data.businessId` where `recordedByUid == request.auth.uid`, `amountPesewas is int`, `amountPesewas > 0`, `amountPesewas <= 1000000000` (GHS 10,000,000 cap), and valid string bounds. **`allow update, delete: if false;`**
- `payments/{paymentId}`: Same strict tenant & integer pesewa validation. **`allow update, delete: if false;`**
- `audit_logs/{logId}`: Append-only (`allow update, delete: if false;`).
- `users/{uid}`: Users cannot set `platformRole == 'admin'` on creation or update.

## 4. Secrets & Privacy
- `.env` is gitignored; `.env.example` holds placeholder keys only.
- AI reminder wording is disabled by default (`VITE_ENABLE_AI=false`) with zero API keys in frontend code.
- Follows Ghana Data Protection Act, 2012 (Act 843): minimal customer fields, tenant-scoped access, and full auditability.
