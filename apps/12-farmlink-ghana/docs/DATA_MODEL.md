# FarmLink Ghana — Data Model

Money is integer pesewas per one unit. Units: kg, bag, crate, bunch, tonne, piece.

| Collection | Doc id | Notes |
|---|---|---|
| `users` | uid | sign-up chooses farmer or buyer. Staff roles are set outside the app |
| `crops` | `cr-*` | public read, administrator write |
| `price_sources` | id | public read, administrator write. Retired sources cannot be used for new prices |
| `market_prices` | id | staff create only, append-only. Needs cropId, unit, region, market, price, active source, observed date |
| `farmers` | owner uid | public read. No phone. Verification is staff-controlled |
| `produce_listings` | id | `draft, active, reserved, sold, hidden, expired`. Farmer and staff have different allowed moves |
| `enquiries` | id | `open -> replied -> closed`. Reply text lives on the enquiry |
| `saved_listings` | `buyerUid_listingId` | owner only |
| `farm_records` | id | private to the farmer |
| `moderation_actions` | id | append-only audit log |

Derived, never stored: median, range, trend, stale flag, enquiry counts.
