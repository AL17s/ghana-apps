# Roadmap — CreditBook GH

## MVP (v1.0 — Current Release, Free Spark Plan)
- Append-only customer credit & repayment ledger in integer pesewas
- Reversing entries with full audit trail
- Derived customer balances, overdue tracking, and debtor ageing reports
- Multi-staff business roles (`owner`, `staff`) + isolated `admin` support console
- Polite English / Ghanaian friendly WhatsApp & SMS copy reminders (zero SMS gateway cost)
- Installable offline-ready PWA (`360px`–`430px` Android + desktop)

## v1.1 — Deferred / Optional Paid Upgrades (Requires Approval Before Enabling)
- **Backend Gemini Proxy (Cloud Run / Functions)**: Server-side secret storage to switch `reminderAiService` from mock/deterministic provider to live Gemini wording generation.
- **Hubtel / Arkesel SMS Dispatch**: Automated SMS reminders once merchant-funded SMS credits are configured.
- **PDF Statement Export & Thermal Bluetooth Receipt Printing**: For market wholesalers in Makola and Kejetia.
