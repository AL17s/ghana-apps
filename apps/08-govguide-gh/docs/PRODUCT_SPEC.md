# Product Specification — GovGuide GH

## Vision
GovGuide GH helps citizens navigate Ghana's public services (Passports, Ghana Card, DVLA Driver's Licence, ORC Business Registration, NHIS, GRA TIN) using strictly verified requirements, statutory GHS fees, official portal links, and regional office locations — eliminating middleman ("goro boy") misinformation.

## Roles
1. **Citizen (`citizen`)**: Searches verified guides, checks statutory fee schedules, saves private readiness checklists, submits outdated-info alerts (`change_suggestions`), and queries the grounded Q&A assistant.
2. **Editor (`editor`)**: Drafts service guides, requirements, fee schedules, and office entries.
3. **Content Reviewer / Administrator (`content_reviewer`, `admin`)**: Verifies official statutory sources, sets `lastVerifiedDate`, publishes verified guides, and records `verification_logs`.
