# MVP.md — TrotroLive Scope & Screens

## 14 MVP Routes & Screens
1. `/login` — Sign in / Register (Email/Password, Google Sign-In, Greater Accra Demo Role Switcher)
2. `/` — Home (Covered Areas Banner, No-Live-Tracking Notice, Quick Origin-Destination Finder, Active Corridor Alerts, Freshness Overview)
3. `/search` — Route Search (Origin/Destination selector, sort preference: Fewest Transfers vs Lowest Fare)
4. `/results` — Route Results (Direct & 1-Transfer graph results, total integer-pesewa fare formatted in GHS, confidence indicator, optional AI route wording interface)
5. `/routes/:routeId` — Route Details (Mate call-out, ordered stops schematic, segments, effective fare, boarding instructions, OSM attribution link, Save Route button)
6. `/stations` — Station Directory (Search & corridor filter across Greater Accra lorry parks)
7. `/stations/:stationId` — Station Details (Local landmarks, boarding bays, departing routes, transfer connections, OSM coordinate link)
8. `/fares` — Fare Information (Effective-dated fare schedule, freshness status, conflicting community fare indicator)
9. `/report-fare` — Report Fare (Submit community fare observation in GHS -> integer pesewas with duplicate guard)
10. `/report-route` — Report Route Change (Submit road diversion, flood, traffic, or bay relocation report)
11. `/saved` — Saved Routes (Personal bookmarked routes & origin-destination pairs)
12. `/community` — Community Reports (Public feed with filter by status `verified` / `pending_review` / `disputed` and clear *"Community Report — Not Official"* badges)
13. `/profile` — Profile (Account details, role badge, submitted report summary, sign out)
14. `/admin` — Admin Route Editor & Moderation (Protected: add/update stations, routes, stops, effective fares; verify/dispute community reports; inspect `audit_logs`)
