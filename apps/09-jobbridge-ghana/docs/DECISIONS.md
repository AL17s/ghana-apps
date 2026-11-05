# Architecture & Product Decisions — JobBridge Ghana

## ADR-001: Enforcing Employer Verification Without Cloud Functions
- **Context**: Employers must be verified before their jobs appear publicly, and Spark plan excludes Cloud Functions.
- **Decision**:
  1. `employers/{employerId}` stores `verificationStatus` (`'pending' | 'verified' | 'suspended'`). Only `moderator` or `administrator` can set `verificationStatus == 'verified'`.
  2. In `firestore.rules`, creating or updating `jobs/{jobId}` with `status == 'published'` requires `get(/databases/$(database)/documents/employers/$(request.resource.data.employerId)).data.verificationStatus == 'verified'` AND `request.resource.data.employerVerified == true`.
  3. On the client, `filterVisibleJobs` also enforces `job.employerVerified === true && job.status === 'published' && !isJobExpired(job.expiresAtDate, todayAccra)` as defense-in-depth.

## ADR-002: Strictly Private Candidate CV Workspace (`cv_records/{uid}`)
- **Context**: Prompt pack mandates "CV text is private to the candidate."
- **Decision**: Key `cv_records` by `{candidateUid}` and restrict `read, write` in `firestore.rules` exclusively to `request.auth.uid == candidateUid` (no employer, moderator, or admin override). CV-to-job comparison runs deterministically on the candidate's device.

## ADR-003: Human-Reviewed Scam Reports Only
- **Context**: Fake recruitment fees ("medical fee", "uniform fee" before interview) are a real threat in Ghana, yet false accusations by competitors also happen.
- **Decision**: `fraud_reports` are readable only by the reporter and `moderator`/`administrator`. Creating a report sets `status == 'pending_review'` and never mutates the `employers` document. Only a human moderator/admin can suspend an employer after investigation, recording an `audit_logs` entry.

## ADR-004: Grounded CV Comparison & Interview Prep Interface
- **Context**: Prompt 6 permits optional AI to compare a CV with a job description, identify matched/missing skills, and generate interview questions, without fabricating qualifications or declaring fraud.
- **Decision**: `VITE_ENABLE_AI=false` by default. `cvCoachService.ts` wraps a deterministic skill-token & experience comparator (`compareCvWithJob`) that extracts only skills actually present in the candidate's CV text + skill tags, computes missing required skills, and generates role-grounded STAR interview practice questions.
