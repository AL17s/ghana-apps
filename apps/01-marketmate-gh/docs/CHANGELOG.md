# Changelog — MarketMate GH

## [1.0.0] — 2026-10-29
### Added
- **Prompt 1**: Initialised Vite + React + TypeScript PWA, `AGENTS.md`, and complete `docs/` specifications.
- **Prompt 2**: Built all 18 mobile-first MVP routes (`Login`, `Onboarding`, `Business Setup`, `Dashboard`, `Products`, `Add Sale`, `Sales History`, `Add Expense`, `Expenses`, `Inventory`, `Customers`, `Credit Book`, `Customer Payment History`, `Suppliers`, `Reports`, `Notifications`, `Settings`, `Admin`) with realistic Makola/Osu Ghanaian merchant seed data.
- **Prompt 3**: Connected Firebase Auth & Firestore with offline cache, `.env.example`, tenant-isolated & arithmetic-checked `firestore.rules`, and live Firebase Emulator rules test suite.
- **Prompt 4**: Implemented product & variant catalogue, derived stock from `inventory_transactions`, stock adjustments with audit reasons, multi-line sales with price snapshots, daily sales totals, and shop expenses.
- **Prompt 5**: Implemented customer credit & partial repayments, derived balances, suppliers, low-stock alerts, weekly & monthly reports, gross profit estimates, and best-selling product rankings.
- **Prompt 6**: Added protected owner/admin moderation & audit log plus disabled-by-default GEB Business Assistant interface reading strictly pre-computed application figures.
- **Prompt 7**: Completed full 18-point MVP audit, unit tests, emulator rules tests, Spark quota verification, and clean PWA production build.
