# Architectural & Product Decisions — FixMyArea Ghana

## ADR-01: Photo Links Only on Free Spark Plan
- **Decision**: Because Firebase Storage requires billing configuration/Blaze on newer projects, accept optional `https://` evidence links in `photo_links` validated on both UI and `firestore.rules`.

## ADR-02: Reporter Identity Separation & Approximate Public Location
- **Decision**: `reports/{reportId}` stores zero reporter name, email, or phone — only `reporterUid` (used strictly for `"My Reports"` query filtering and owner read tracking) and `approximateArea` + `publicLandmark`. Public screens never render `reporterUid` or reporter PII.

## ADR-03: Strict Official Status Gate in `firestore.rules`
- **Decision**: Residents creating `reports/{reportId}` must set `officialStatus == 'SUBMITTED'`. Updates to `officialStatus`, `assignedAgencyId`, `resolutionSummary`, or `duplicateOfReportId` — as well as appending `status_updates/{updateId}` — are permitted **only** when `userRole() in ['community_moderator', 'municipal_officer', 'admin']`.

## ADR-04: Derived Support Votes (`support_votes/{reportId_uid}`)
- **Decision**: Each resident can support an issue at most once via deterministic document ID `{reportId}_{uid}`, preventing double-upvoting without Cloud Functions.

## ADR-05: Optional Category / Duplicate Suggestion Helper (`VITE_ENABLE_AI=false`)
- **Decision**: Disabled by default behind `issueClassifierService.ts` with deterministic keyword matching fallback; human moderation remains authoritative.
