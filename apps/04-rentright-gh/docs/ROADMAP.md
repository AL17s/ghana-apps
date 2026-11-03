# Roadmap — RentRight GH

## MVP (Current — Free Spark Tier)
- Shared tri-party tenancy records (`landlord`, `tenant`, `property_manager`) with strict Firestore isolation.
- Deterministic rent coverage date & countdown engine from dated integer-pesewa payment receipts.
- Maintenance ticket status workflow (`OPEN` → `ACKNOWLEDGED` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`) with audit history.
- Rent expiry reminders and non-legal-advice Ghana Rent Control / move-in checklists.
- Disabled-by-default informational agreement summary service (`VITE_ENABLE_AI=false`).

## V2 (Deferred Paid / External Integrations)
- Server-side PDF receipt signing and Ghana Card identity verification via licensed KYC provider.
- Optional WhatsApp/SMS rent expiry notifications once Blaze + messaging budget is approved.
- Server-proxied Gemini agreement plain-language explainer (keeping legal disclaimers mandatory).
