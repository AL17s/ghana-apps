# MVP Scope — MedFind Ghana

## Screens & Routes (11 Routes)
1. `/` — **Medicine Search & Search Results**: Instant search by generic name, brand alias, or spelling variation with non-medical-advice banner.
2. `/medicine/:id` — **Medicine Details & Price Display**: Verified strength/form, prescription-required badge, participating pharmacies sorted by fresh `'in stock'` vs `'unconfirmed'`, and dated indicative GHS prices.
3. `/pharmacies` — **Pharmacy Directory**: Licensed participating pharmacies filterable by city (Accra, Kumasi, Tema, Takoradi).
4. `/pharmacy/:id` — **Pharmacy Profile**: Landmark directions, operating hours, phone contact, verification status, and reported stock list.
5. `/operator` — **Availability Update & Price Update**: Pharmacy operator console to post timestamped stock updates (`IN_STOCK` / `OUT_OF_STOCK`) and dated indicative prices in GHS.
6. `/prices` — **Indicative Price Comparison**: Dated indicative pack prices across participating pharmacies.
7. `/saved` — **Saved Medicines**: Private user watchlist (`saved_medicines`).
8. `/alerts` — **Availability Alert Requests**: Private user restock alert requests by city (`alerts`).
9. `/safety` — **Safety Information**: Zero-medical-advice policy, FDA Ghana / Pharmacy Council verification notes, and prescription safety reminders.
10. `/admin` — **Admin & Catalogue Verification**: Pharmacy verification, medicine alias management, stale inventory review, and `verification_records` audit trail.
11. `/auth` — **Authentication & Demo Role Switcher**: Email/Password + Google Sign-In and instant demo role testing.
