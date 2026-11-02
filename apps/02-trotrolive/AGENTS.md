# AGENTS.md — TrotroLive Permanent Engineering & Product Rules

## 1. Product-Specific Rules for TrotroLive (Non-Negotiable)
1. **Explicit Coverage Scope**: Coverage is limited to documented corridors (MVP covers Greater Accra corridors: Kwame Nkrumah Circle, Madina Zongo Junction, Kaneshie Market, Tema Station Accra Central, Lapaz, Achimota New Station, 37 Lorry Park, Kasoa New Market, and Spintex / Tetteh Quarshie). Every discovery screen MUST clearly display which corridors are covered.
2. **Data Freshness Always Visible**: Every route, fare, and community condition report MUST display its last-verified or reported timestamp (`Africa/Accra`) and a deterministic freshness confidence indicator (`HIGH`, `MEDIUM`, `STALE`, or `CONFLICTING`).
3. **Never Imply Live Vehicle Tracking**: TrotroLive is a static corridor graph, effective fare table, and community report guide — despite the brand name, the UI MUST NEVER claim or imply live GPS bus/trotro vehicle tracking, live seat availability, or real-time arrival countdowns.
4. **OpenStreetMap & Tile Discipline**: Never use paid Google Maps APIs. Use schematic corridor stop visualisations by default for ultra-low data usage on Ghanaian 3G networks, and when linking or rendering OpenStreetMap coordinates, always include explicit `© OpenStreetMap contributors` attribution and respect OSM tile usage limits.
5. **Never Hide Conflicting Fare/Route Reports**: When community contributors submit unverified fares that differ from the stored effective fare, surface a clear `CONFLICTING` / `Community Report — Not Official` badge and moderation path rather than silently overwriting or hiding reports.

## 2. Ghana Context & Low-Bandwidth Mobile Discipline
- **Currency**: Store all fares and reported amounts as **integer pesewas** (`1 GHS = 100 pesewas`). Parse user GHS input with deterministic string digit math (`parseGHSToPesewas`) and format as `GHS` only for display (`formatGHS`).
- **Timezone**: Format dates and timestamps in `Africa/Accra` (`GMT+0`).
- **Authentic Ghanaian Data**: Use genuine lorry parks, mates' call-outs, landmarks (e.g., *Circle Neoplan*, *Madina Zongo Junction*, *Kaneshie Overhead*, *Lapaz Nyamekye*, *Tema Station*, *37 Military Hospital Lorry Park*, *Kasoa Overhead*), and zero lorem ipsum.
- **Mobile-First Layout**: Target `360px`–`430px` Android phones first, scaling cleanly to desktop with `>= 44px` touch targets, accessible labels, keyboard focus rings, and zero horizontal overflow.

## 3. Infrastructure & Security Constraints (Spark Free Tier Only)
- Use Git, Firebase Auth (Email/Password + Google Sign-In), and Cloud Firestore Standard on the free Spark plan only.
- **Forbidden**: Blaze billing, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone auth, paid maps, or hardcoded secrets.
- **Least Privilege & Firestore Rules**: Users cannot self-assign `moderator` or `admin` privileges. Public transit reference data (`stations`, `routes`, `route_segments`, `route_stops`, `fares`) is read-accessible while writes are strictly gated to verified `moderators` / `admin`. `saved_routes` are strictly private to each owner UID.
- **AI Safety**: AI is **off by default** (`VITE_ENABLE_AI=false`). The route explanation interface may only phrase an already-computed `DiscoveredJourney` from `routeGraph.ts` — it must never invent routes, stops, or fares.

## 4. Process & Quality Bar
- Keep graph pathfinding, transfer fare summation, and freshness scoring 100% deterministic and unit-tested.
- Run unit tests, live Firestore Emulator security rules tests, and production PWA build before committing.
