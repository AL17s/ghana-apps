# Roadmap — QueueGH

## MVP (Current — Free Spark Plan, Zero AI)
- Facility directory & nearby/city search across hospitals, banks, passport/DVLA/NIA offices, and utilities.
- Transparent statistical queue estimation (45-min half-life recency decay + report volume confidence + conflict detection).
- Two-tap queue reporting with 30-minute per-user per-facility cooldown.
- Historical wait patterns by day/time, favourites, verified institution operator updates, and admin moderation audit logs.

## Future V2 Exploration (Deferred)
- **Optional Anomaly Detection Research (Not in MVP)**: Explore server-side ML/Gemini anomaly scoring only if coordinated spam reports outgrow deterministic spread & cooldown rules (requires backend key custody; strictly excluded from MVP).
- Optional SMS/USSD dial-in queue check (`*713*...#`) for feature-phone users once telecom budget is approved.
