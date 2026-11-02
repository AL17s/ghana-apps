# DATA_MODEL.md — TrotroLive Firestore Schema

All fares are stored as **positive integer pesewas** (`1 GHS = 100 pesewas`). Timestamps are ISO-8601 strings formatted in `Africa/Accra`.

## Collections
1. **`users/{uid}`**
   - `uid`, `fullName`, `email`, `role` (`'passenger' | 'contributor' | 'moderator' | 'admin'`), `homeCorridor`, `createdAt`, `updatedAt`
2. **`moderators/{uid}`**
   - `uid`, `fullName`, `corridorScope`, `role` (`'moderator' | 'admin'`), `active` (`boolean`), `assignedByUid`, `createdAt`, `updatedAt`
3. **`stations/{stationId}`**
   - `id`, `name`, `localCallName`, `corridor`, `landmark`, `latitude`, `longitude`, `covered` (`boolean`), `active` (`boolean`), `lastVerifiedAt`, `updatedByUid`
4. **`routes/{routeId}`**
   - `id`, `code`, `name`, `mateCallOut`, `originStationId`, `destinationStationId`, `corridor`, `unionName`, `estimatedMinutes`, `active` (`boolean`), `lastVerifiedAt`, `updatedByUid`
5. **`route_segments/{segmentId}`**
   - `id`, `routeId`, `sequence` (`int >= 1`), `fromStationId`, `toStationId`, `distanceKm`, `typicalMinutes`, `roadVia`
6. **`route_stops/{stopId}`**
   - `id`, `routeId`, `stationId`, `stopOrder` (`int >= 1`), `stopName`, `alightLandmark`, `isTransferHub` (`boolean`)
7. **`fares/{fareId}`**
   - `id`, `routeId`, `originStationId`, `destinationStationId`, `amountPesewas` (`int > 0`), `effectiveFrom` (`YYYY-MM-DD`), `source` (`'GPRTU_TARIFF' | 'MODERATOR_VERIFIED'`), `active` (`boolean`), `verifiedAt`, `verifiedByUid`
8. **`fare_reports/{reportId}`**
   - `id`, `routeId`, `originStationId`, `destinationStationId`, `reportedPesewas` (`int > 0`), `mateNote`, `status` (`'pending_review' | 'verified' | 'disputed'`), `reporterUid`, `reporterName`, `moderationNote`, `businessDate` (`YYYY-MM-DD`), `createdAt`, `reviewedAt`, `reviewedByUid`
9. **`route_reports/{reportId}`**
   - `id`, `routeId`, `stationId` (`string | null`), `reportType` (`'DIVERSION' | 'FLOODING' | 'HEAVY_TRAFFIC' | 'BAY_MOVED' | 'LONG_QUEUE'`), `summary`, `status` (`'pending_review' | 'verified' | 'disputed' | 'resolved'`), `reporterUid`, `reporterName`, `moderationNote`, `createdAt`, `reviewedAt`, `reviewedByUid`
10. **`saved_routes/{savedId}`** (Deterministic ID `{uid}_{originStationId}_{destinationStationId}`)
    - `id`, `uid`, `label`, `originStationId`, `destinationStationId`, `preferredRouteId` (`string | null`), `createdAt`
11. **`audit_logs/{logId}`** (Append-only)
    - `id`, `actorUid`, `actorName`, `action`, `targetCollection`, `targetId`, `details`, `createdAt`
