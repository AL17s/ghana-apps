# Product Specification & MVP — FloodWatch Ghana (9 Screens)
Screens:
1. Flood Map / Corridor List (`/`) — Persistent "Not an emergency service" banner + NADMO/112 link + live decayed hazard cards.
2. Report Flood (`/report`) — Location, road, depth severity, note, optional `https://` photo link (`unverified` badge), deterministic time-bucket duplicate guard.
3. Road Conditions (`/roads`) — Road passability rollup (`Passable`, `Caution / Ankle-Knee`, `Likely Impassable`, `Authority Closed`).
4. Report Details (`/report/:reportId`) — Timeline, confidence decay readout, "Confirm Still Flooded" and "Water Receded" actions.
5. Nearby Alerts (`/alerts`) — Active flood & authority advisories.
6. Safe Route Info Placeholder (`/safe-routes`) — Static Spark-safe corridor advisory placeholder explaining why live paid turn-by-turn routing is deferred.
7. Flood History (`/history`) — Historical seasonal log across Accra, Kumasi, Takoradi.
8. Emergency Information (`/emergency`) — Verified Ghana emergency hotlines & flood safety checklist.
9. Admin Moderation (`/admin`) — Report moderation, severity corrections, official update verification, emergency contacts management + audit log.
