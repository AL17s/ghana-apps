# Test Plan & Spark Quota Estimate — JobBridge Ghana

## Automated Tests
1. **Unit Tests (`tests/jobEngine.unit.test.ts`)**:
   - Enforces verified-employer-only and non-expired job visibility (`filterVisibleJobs`).
   - Deterministic CV-to-Job skill comparison (`compareCvWithJob`) extracts matched/missing skills without fabricating skills absent from the CV, and computes match percentage accurately.
   - Salary band validation and integer pesewa formatting.
2. **Firestore Security Rules Tests (`tests/firestore.rules.test.ts`)**:
   - Blocks cross-user and admin/employer reads of private `cv_records/{candidateUid}` (unauthorised read & privacy boundary).
   - Blocks unverified employer from publishing a live job (`status: 'published'`) (unauthorised write).
   - Blocks candidate from self-assigning `administrator` role (privilege escalation).
   - Blocks employer A from reading/updating applications belonging to employer B (cross-tenant access).
   - Allows moderator/admin to verify an employer, after which the verified employer can publish a job with valid integer-pesewa salary bounds.

## Spark Free-Tier Read/Write Estimate (100 Daily Active Users)
- **Daily Reads**: ~2,800 reads/day (paginated 20-job feed + saved jobs + application tracker) — **5.6%** of the 50,000/day Spark free read quota.
- **Daily Writes**: ~350 writes/day (applications, saved jobs, employer updates, moderation actions) — **1.75%** of the 20,000/day Spark free write quota.
