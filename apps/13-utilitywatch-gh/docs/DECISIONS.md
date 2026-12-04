# Decisions — UtilityWatch GH

## Plan
1. Scaffold a React + TypeScript + Vite PWA inside the monorepo, reusing `@ghana-apps/core`.
2. Build the 8 MVP screens behind a data service with a local seed fallback.
3. Implement deterministic clustering and restored-service logic with unit tests.
4. Author Firestore rules (via the rules specialist) and emulator tests.
5. Add moderation: provider records, official-update verification, report moderation, cluster review, abuse controls.

## ADR-001: Deterministic clustering — radius and time window
- **Grid cell:** `cellId = floor(lat / 0.01) + ":" + floor(lng / 0.01)`. At Ghana's latitude (4.5°–11°N) one cell is about 1.11 km north–south by 1.09–1.11 km east–west. That is the documented "radius".
- **Window:** a report is *active* if it was reported in the last **3 hours** (180 minutes) of the evaluation time.
- **Cluster:** active outage reports with the same `utilityType` and `cellId`.
  - `single_report` — 1 distinct reporter.
  - `likely_outage` — 2 or more distinct reporters (same person reporting twice counts once).
- **Restored:** a cluster becomes `likely_restored` when, after its latest outage report, there are at least 2 distinct restored reports, **or** at least as many distinct restored reporters as outage reporters. A verified provider "restored" update for the same area and utility always marks it `provider_restored`.
- **Why a grid and not a radius search:** it is deterministic, needs no geo-query index, and costs zero extra Firestore reads on the Spark plan. Trade-off: two reports 50 m apart can fall either side of a cell edge. We accept that for the MVP and show the area name so people can still judge.

## ADR-002: Community vs provider-confirmed
- `utility_reports` are always labelled "Community report".
- `official_updates` carry `verificationStatus: 'pending' | 'verified' | 'rejected'`. Only moderators/administrators can set `verified`, and only `verified` updates get the blue "Provider-confirmed" style. Firestore rules stop any non-staff write of `verified`.

## ADR-003: Abuse controls without Cloud Functions
- Report ID = `${uid}_${utilityType}_${cellId}_${bucket}`, where `bucket = floor(epochMinutes / 30)`. One user can file at most one report per utility, cell and 30-minute bucket; a repeat write fails the `create` rule because the document already exists.
- Moderators can hide abusive reports (`status: 'hidden'`), recorded in `moderation_actions`.

## ADR-004: Clusters are derived, not trusted
- Clusters are computed on the client from the bounded report window. `outage_clusters` documents are only moderator review notes (reviewed / false alarm), never a source of report counts.
