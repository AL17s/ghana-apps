# Security — UtilityWatch GH

- **Roles:** self sign-up may only choose `public_user` or `community_reporter`. `provider`, `moderator` and `administrator` are assigned by an administrator. Rules block self-escalation.
- **Reports:** create requires sign-in, `reporterUid == auth.uid`, the deterministic ID prefix, a valid utility type and kind, `status == 'active'`, a note of at most 280 characters. Reporters cannot edit or delete after posting; only staff can hide (`status: 'hidden'`). Public reads see only `active` reports and never the reporter's profile.
- **Official updates:** a `provider` may submit with `verificationStatus == 'pending'` only. Only staff may set `verified` or `rejected`. Public reads see only `verified` updates.
- **Providers, locations:** public read, staff (locations) / administrator (providers) write.
- **Clusters:** derived on the client; `outage_clusters` are staff review notes only.
- **Moderation actions:** staff read, staff create with `actorUid == auth.uid`, append-only.
- **Trade-off (no Cloud Functions):** report counts cannot be server-aggregated, so clients compute clusters from a bounded window. A malicious client can only lie to itself.
- **No AI and no secrets** in the frontend.
