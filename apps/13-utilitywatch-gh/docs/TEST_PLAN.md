# Test Plan — UtilityWatch GH

## Unit (`tests/outageClustering.unit.test.ts`)
- Grid cell calculation is deterministic and matches the 0.01° rule.
- Reports outside the 3-hour window are excluded.
- Duplicate reports from one reporter count once; 2 distinct reporters make `likely_outage`.
- Restored logic: 2 distinct restored reports after the latest outage → `likely_restored`; verified provider restore → `provider_restored`; pending provider updates are ignored.
- Deterministic report ID with 30-minute bucket.

## Rules (`tests/firestore.rules.test.ts`, emulator port 8096)
- Unauthenticated report write is blocked (unauthorised write).
- A reporter cannot read another user's profile (unauthorised read).
- Self-assigning `moderator` at sign-up is blocked (privilege escalation).
- A provider cannot publish an update as `verified`; a non-staff user cannot verify someone else's update (cross-tenant / integrity).
- A reporter cannot edit another reporter's report; staff can hide it.

## Manual
- All 8 routes at 360 px and desktop, offline banner, empty/loading/error states.

## Spark quota estimate (100 daily active users)
- Reads: ~100 × (200 reports + 30 updates + 10 locations) ≈ 24,000/day → 48% of 50,000. Mitigation: 24-hour window and limit(200); IndexedDB persistence.
- Writes: ~100 × 3 ≈ 300/day → 1.5% of 20,000.
