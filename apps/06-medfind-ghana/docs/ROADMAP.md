# Roadmap — MedFind Ghana

## MVP (Current — Free Spark Plan)
- Verified medicine & alias search with deterministic typo/spelling matcher (`VITE_ENABLE_AI=false`).
- Strict 48-hour freshness window (`'in stock'` vs `'unconfirmed'`), dated indicative integer-pesewa prices, pharmacy profiles, private saved medicines & alert requests, safety policy, and admin verification logs.

## V2 (Deferred)
- Direct POS inventory webhook sync for large pharmacy chains once server infrastructure is approved.
- Server-proxied spelling normalization experiment (strictly constrained to verified medicine IDs; never clinical advice).
