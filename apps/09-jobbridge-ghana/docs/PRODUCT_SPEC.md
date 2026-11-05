# Product Specification — JobBridge Ghana

## Problem Statement
Job seekers in Ghana face unverified postings, fake recruitment fee scams ("medical/uniform fees"), opaque application statuses, and generic CVs unaligned with employer requirements.

## Core Value Proposition
1. **Verified Employers Only**: No job appears on the public feed until the employer's Ghana Business Registration (ORC/RGD) and HR contact have been verified by a human moderator.
2. **Private Grounded CV Comparison**: Candidates keep a strictly private CV workspace (`cv_records`) and compare their actual skills against any job description without fabricating qualifications.
3. **Human-Reviewed Scam Reporting**: Suspected fee demands or impersonation reports go straight to a moderation queue; the platform never auto-labels an employer as fraudulent without human investigation.

## Roles
- `candidate`: Browse verified jobs, save jobs, maintain private CV & candidate profile, run CV/job skill comparisons + interview practice, track applications, report suspected scams.
- `employer`: Register employer profile, submit verification documents/references, post jobs (published only once verified), review candidate applications.
- `moderator`: Verify employers, moderate job listings, investigate fraud reports, archive expired jobs.
- `administrator`: All moderator powers plus role governance, platform settings, and full audit trail review.
