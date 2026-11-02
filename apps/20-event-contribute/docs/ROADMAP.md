# Product Roadmap — EventContribute

## Delivered in v1.0 MVP (Spark Plan)
- Multi-role event management (`owner`, `treasurer`, `organiser`, `viewer`, isolated platform `admin`).
- Separate append-only `pledges` (promised) and `contributions` (received) ledgers + `payments` & `expenses` ledgers.
- Live 4-way reconciliation (`Expected`, `Received`, `Outstanding`, `Remaining Balance`), committee `announcements`, published `reports`, CSV export, and respectful appreciation/reminder templates.

## Deferred Paid Features (v2.0+)
1. **Automated MoMo USSD Shortcode (*Nsawa* Auto-Reconciliation)**: Requires licensed Ghana payment aggregator (Hubtel / Paystack) and Blaze webhook Cloud Functions.
2. **Bulk SMS Appreciation Dispatch**: Requires paid Sender-ID SMS credits; v1 provides instant WhatsApp / clipboard respectful appreciation messages (*"Medaase paa"*).
3. **Server-Side Gemini Wording Proxy**: Requires Blaze Cloud Functions to hold `GEMINI_API_KEY` server-side; v1 ships deterministic respectful templates + clearly labelled mock provider behind `EventWordingAssistant`.
