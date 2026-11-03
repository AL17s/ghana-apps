# Changelog — QueueGH

## [0.1.0] — 2026-11-03
### Added
- Initialized `@ghana-apps/queuegh` mobile-first PWA (`AGENTS.md`, 8 `docs/*.md` files, zero AI in MVP per Prompt 6).
- Implemented `queueWeighting.ts` with documented 45-minute half-life recency decay, volume confidence, conflict surfacing, and 30-minute per-user per-facility cooldown buckets.
- Built all 11 MVP screens separating **UNOFFICIAL COMMUNITY REPORT** estimates from **OFFICIAL INSTITUTION UPDATE** notices.
- Authored `firestore.rules` enforcing deterministic cooldown IDs, RBAC, verified operator institution scoping, and private favourites isolation.
