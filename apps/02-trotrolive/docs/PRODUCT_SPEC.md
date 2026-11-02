# PRODUCT_SPEC.md — TrotroLive

## 1. Overview
**TrotroLive** is a mobile-first Ghana public transport navigation PWA helping commuters discover trotro stations, direct routes, 1-transfer interchanges, union fares in GHS, and moderated community route condition reports across covered corridors.

## 2. Covered MVP Geography
- **Covered Zone**: Greater Accra Metropolitan & Peri-Urban Corridors (Kwame Nkrumah Circle, Madina Zongo Junction, Kaneshie Market Complex, Tema Station Accra Central, Lapaz Nyamekye, Achimota New Station, 37 Lorry Park, Kasoa New Market, Spintex / Tetteh Quarshie).
- **Non-Goals in MVP**: Nationwide intercity STC/VIP ticketing, live GPS vehicle telemetry, or automated MoMo fare payment.

## 3. User Roles
1. **Passenger (`passenger`)**: Browse stations, search direct & 1-transfer routes, save personal routes, view fares and community reports, submit community fare/route reports when signed in.
2. **Community Contributor (`contributor`)**: Recognised frequent reporter with contributor badge on submitted fare and route condition reports.
3. **Driver / Mate (`driver_mate`)**: Documented for Phase 2 union bay status updates.
4. **Moderator (`moderator`)**: Verify/dispute `fare_reports` and `route_reports`, update `fares` and route freshness timestamps, log moderation audit entries.
5. **Administrator (`admin`)**: Full station, route, segment, stop, fare, and moderator roster administration + audit log oversight.

## 4. Core User Journeys
- Search Origin -> Destination and receive ranked **Direct** and **1-Transfer** trotro journeys with boarding lorry park, mate call-out, transfer interchange, estimated total fare (`GHS`), and freshness confidence badge.
- Inspect Station Directory & Station Details with local landmarks and departing trotro bays.
- Submit a **Community Fare Report** or **Route Condition Report** (labelled *"Community Report — Not Official"* until verified).
- Save frequent commute routes privately per user (`saved_routes`).
- Moderate pending reports and update official effective fares in `/admin` with full `audit_logs`.
