# Decisions, Product Spec, Data Model, Security, Test Plan, Roadmap & Changelog — DeliveryAddress GH

## Key Decisions
1. **Single-Snapshot Public Share Isolation**: When a user shares an address, `buildShareSnapshot` projects ONLY the selected fields (`shareGps`, `shareCoordinates`, `shareLandmark`, `shareBuilding`, `sharePhotoLink`, `shareInstructions`) into `shared_addresses/{token}` and writes metadata to `share_tokens/{token}`. Public couriers only ever `get` `shared_addresses/{token}` (`allow list: if false` in `firestore.rules`), guaranteeing zero enumeration and zero access to other saved `addresses`!
2. **All 12 MVP Screens**: My addresses (`/`), add address (`/add`), address details (`/address/:id`), GhanaPost GPS (`/gps`), coordinates (`/coordinates`), landmark (`/landmark`), building description (`/building`), entrance photo link (`/photo`), delivery instructions (`/instructions`), share address (`/share`), active share links (`/links`), public courier view (`/s/:token`), settings & admin abuse support (`/settings`).
3. **No AI in MVP** (`docs/ROADMAP.md` future note only).
4. **Spark Quota (100 DAU)**: ~1,400 reads/day (2.8% of 50k limit), ~180 writes/day (0.9% of 20k limit).
