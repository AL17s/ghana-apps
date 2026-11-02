# SECURITY.md — TrotroLive Security & Privacy Model

## 1. Access Control Matrix
- **Public Reference Collections (`stations`, `routes`, `route_segments`, `route_stops`, `fares`)**:
  - Read: Authenticated commuters (or public read for transit lookup — restricted to authenticated sessions in Firestore rules per Spark security posture so anonymous scrapers cannot exhaust daily read quotas; offline seed works locally before sign-in).
  - Write (`create`, `update`): Strictly restricted to active `moderators/{uid}` or `admin`. `delete` is disabled (`allow delete: if false`) in favour of `active: false` archiving.
- **Community Reports (`fare_reports`, `route_reports`)**:
  - Read: Authenticated users (transparent community feed with explicit `pending_review` / `verified` / `disputed` status).
  - Create: Authenticated user (`reporterUid == request.auth.uid`) with mandatory initial `status == 'pending_review'` and positive integer `reportedPesewas` (`100..50000` pesewas).
  - Update: Strictly restricted to active `moderators` / `admin` updating moderation fields (`status`, `moderationNote`, `reviewedAt`, `reviewedByUid`), preserving original reporter fields immutable.
  - Delete: Blocked (`false`).
- **Private Saved Routes (`saved_routes/{savedId}`)**:
  - Strictly isolated to `uid == request.auth.uid` on both read and write. Cross-user access is blocked even for moderators.
- **Role & Privilege Escalation Prevention**:
  - Self-registration on `users/{uid}` enforces `role in ['passenger', 'contributor']`.
  - `moderators/{uid}` can only be created or updated by `admin`.
- **Audit Logs (`audit_logs`)**:
  - Append-only (`allow update, delete: if false`), readable and creatable only by active `moderators` or `admin`.

## 2. Data Protection (Ghana Act 843)
- Collects minimal personal info (display name + email). No GPS background tracking of commuters' phones is performed.

## 3. AI Key Protection
- `VITE_ENABLE_AI` defaults to `false`. No Gemini API key is bundled in frontend code. Switching to live Gemini requires a backend proxy in a future phase.
