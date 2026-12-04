# Product Specification — UtilityWatch GH

## Problem
"Is it just my house, or is the whole area off?" Households and small businesses in Ghana often cannot tell whether a power cut, water outage or network drop is local or widespread, or whether the provider has acknowledged it.

## Solution
A community outage board that groups nearby recent reports deterministically and shows provider-confirmed updates in a clearly different style.

## Roles
- **public user** — browse current outages, cluster details, provider updates and history without signing in.
- **community reporter** — signed-in user who reports outages and restored service.
- **provider account (later)** — a utility staff account that submits official updates; in the MVP these go to moderators for verification.
- **moderator** — moderates reports, verifies official updates, reviews clusters.
- **administrator** — everything a moderator can do plus provider records and role management.

## Utility types
`electricity` (ECG / NEDCo), `water` (Ghana Water Limited), `mobile_network`.
