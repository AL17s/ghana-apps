# TEST_PLAN.md — TrotroLive Verification & Spark Quota Estimate

## 1. Unit Tests (`tests/routeGraph.unit.test.ts`)
- Direct route discovery between two stations on the same corridor (e.g., *Circle Neoplan* -> *Madina Zongo Junction*) with exact integer-pesewa fare lookup.
- 1-transfer graph discovery across corridors (e.g., *Kasoa New Market* -> *Kaneshie Market* -> *Madina Zongo Junction* or *Lapaz* -> *Circle* -> *Tema Station*) summing both leg fares in integer pesewas without float drift.
- Freshness confidence calculation (`HIGH` <= 14 days, `MEDIUM` 15–45 days, `STALE` > 45 days, `CONFLICTING` when pending community fare report differs from official fare).
- Step-by-step commuter boarding instruction generation.

## 2. Firestore Emulator Security Rules Tests (`tests/firestore.rules.test.ts`)
1. Unauthenticated read/write blocked across transit and user collections.
2. Privilege escalation blocked: passenger cannot self-assign `role: 'admin'` or write to `moderators/{uid}`, and cannot write official `fares` or `routes`.
3. Cross-user privacy: User B cannot read or delete User A's `saved_routes`.
4. Community reporting integrity: passenger can create `fare_reports` only with `status == 'pending_review'` and positive integer pesewas; passenger cannot self-verify (`status: 'verified'`).
5. Moderator permissions & append-only audit logs: active moderator can verify `fare_reports`, update `fares`, and append `audit_logs`, while `audit_logs` update/delete are rejected.

## 3. Spark Free-Tier Read/Write Estimate (100 Daily Active Commuters)
- Reference catalog (`stations`, `routes`, `route_segments`, `route_stops`, `fares`) is ~55 small documents cached per session: `100 * 55 = 5,500 reads/day` (~11% of 50,000 free daily Spark reads).
- Community report & saved-route writes: ~80 writes/day (`0.4%` of 20,000 free daily Spark writes).
