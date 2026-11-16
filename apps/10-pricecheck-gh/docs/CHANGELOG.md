# Changelog — PriceCheck GH

## [1.0.0] — 2026-11-03
### Added
- Built `@ghana-apps/pricecheck-gh` mobile-first PWA on Firebase Spark free plan.
- Implemented all 10 MVP routes (`search`, `product-details`, `variant`, `price-list`, `price-history`, `submit-price`, `merchant-profile`, `shopping-list`, `report-price`, `admin`).
- Added deterministic `priceStatsEngine.ts` enforcing median + sample size + date range on every price display, IQR/median outlier flagging, and shopping list basket calculation.
- Authored `firestore.rules` preventing verified-merchant spoofing, privilege escalation, and cross-merchant tampering; verified via live Firestore Emulator tests.
