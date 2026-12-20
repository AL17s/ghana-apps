# AGENTS.md — DeliveryAddress GH Permanent Engineering Rules

## 1. Ghana Context & Money / Time
- Currency: GHS (`formatGHS` / integer pesewas if any future fee is added).
- Timezone: `Africa/Accra` across temporary share link expiry timestamps and delivery window notes.
- Sample data: Authentic GhanaPost GPS digital address format (e.g. `GA-183-8164`, `GE-215-4402`, `AK-039-5021`), landmarks ("Two junctions past Melcom East Legon", "Blue metal gate opposite Bethel Pharmacy"), zero lorem ipsum.
- Mobile-first: Designed for couriers and residents on `360px–430px` Android screens with `>= 44px` touch targets.

## 2. Security, Privacy (Act 843) & Spark Discipline
- Spark plan only (no Blaze, Cloud Functions, Storage, SMS, or paid maps). Zero secrets (`.env.example` only).
- **No AI in MVP**: Pure deterministic token generation and snapshot projection.
- Administrators handle platform support & abuse controls and must NEVER browse or list private saved user addresses unnecessarily.

## 3. DeliveryAddress GH Specific Product Rules (NON-NEGOTIABLE)
1. **Unguessable Temporary Share Tokens**: Share links use cryptographically random unguessable tokens (`crypto.getRandomValues` >= 24 chars), an explicit expiry (`expiresAt`), and immediate revoke support (`revoked: true`).
2. **Single Snapshot Document Isolation**: The public share page reads **only a single `shared_addresses/{token}` document** (`get`, never `list`) containing **only the exact fields the user chose to share** — it NEVER reads or exposes `addresses` or lists other saved addresses of that user!
