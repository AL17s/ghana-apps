# DECISIONS.md — TrotroLive Architectural Decisions

## ADR-01: Static Corridor Graph + Explicit Coverage Notice (No Live Vehicle Tracking)
- **Context**: Ghanaian trotro minibuses operate across GPRTU/PROTOA union lorry parks without public GPS transponders. Pretending to show live moving vehicle icons misleads commuters.
- **Decision**: Implement a persistent banner and per-screen badge stating covered Greater Accra corridors and explicitly clarifying *"Static Corridor & Community Fare Guide — Not Live GPS Vehicle Tracking"*. Compute direct and 1-transfer journeys deterministically from `stations`, `routes`, `route_segments`, `route_stops`, and `fares`.

## ADR-02: Schematic Corridor Diagram + Attributed OpenStreetMap Links
- **Context**: Paid mapping APIs violate the Spark free-plan constraint, and heavy map tile downloads penalise low-bandwidth Android users and risk OSM tile usage limits.
- **Decision**: Render an accessible, zero-tile-overhead schematic stop-sequence corridor diagram on Route Details, paired with direct coordinate deep-links to OpenStreetMap carrying explicit `© OpenStreetMap contributors` attribution. Full interactive Leaflet tile layers remain optional when self-hosted or rate-limited tiles are configured.

## ADR-03: Effective-Dated Fares in Integer Pesewas + Non-Destructive Community Conflict Flagging
- **Context**: GPRTU/Ministry of Transport fare adjustments happen periodically, while mates sometimes charge slightly different fares during rain or fuel shifts. Without Cloud Functions, community users cannot directly overwrite official `fares`.
- **Decision**: Store official fares in `fares` (integer pesewas + `effectiveFrom` YYYY-MM-DD + `verifiedAt`) writable only by `moderators` / `admin`. Signed-in passengers/contributors append `fare_reports` (`status: 'pending_review'`). Deterministic client logic compares pending/recent reports against the active fare and surfaces a `CONFLICTING` confidence badge until a moderator verifies or dismisses the report.

## ADR-04: Role Enforcement Without Cloud Functions
- **Context**: Spark plan has no Cloud Functions for Custom Claims minting.
- **Decision**: `users/{uid}` forces `role == 'passenger'` (or `'contributor'`) on self-creation, while privileged transit editing and moderation check `exists(/databases/$(database)/documents/moderators/$(request.auth.uid))` (`active == true`) or `users/{uid}.role == 'admin'`. Users can never self-create or edit `moderators/{uid}`.
