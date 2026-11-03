# MVP Scope — QueueGH

## Screens & Routes (11 Routes)
1. `/` — **Nearby or Search**: Quick search by city, category, and queue status with unofficial community vs official update badges.
2. `/directory` — **Facility Directory**: Full Ghana service centre list (Hospitals, Banks, Civic Offices, Utilities).
3. `/facility/:id` — **Facility Details**: Weighted wait estimate, freshness timestamp, supporting report count, confidence badge, recent unofficial reports, and official institution updates.
4. `/status` — **Current Queue Status Board**: Live comparison sorted by shortest or longest current waits.
5. `/report` — **Submit Queue Report**: Two-tap queue level (`LIGHT`, `MODERATE`, `BUSY`, `VERY_LONG`) + minutes waited with 30-minute per-facility cooldown enforcement.
6. `/favourites` — **Favourites**: Saved service centres for one-tap morning checks.
7. `/patterns` — **Historical Pattern**: Typical waiting times by day of week and time band (`07:00–10:00`, `10:00–13:00`, `13:00–16:00`).
8. `/institution` — **Institution Dashboard**: Verified operators publish timestamped official updates (e.g. system outage or extra counter open).
9. `/notifications` — **Notifications**: Stale-data notices, official alerts on favourited facilities, and cooldown status.
10. `/admin` — **Admin Moderation**: Suspicious report review (archive/flag, never silent deletion), institution verification, and `moderation_actions` audit log.
11. `/auth` — **Authentication & Demo Role Switcher**: Email/Password + Google Sign-In and instant demo role testing.
