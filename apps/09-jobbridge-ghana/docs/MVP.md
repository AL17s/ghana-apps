# MVP Scope — JobBridge Ghana

## Included Screens & Routes (12)
1. **Job Feed (`feed`)**: Verified-only active jobs in Accra, Kumasi, Tema, Takoradi, Tamale, and remote roles with salary bands formatted in `GHS`.
2. **Search & Filters (`search`)**: Filter by region/city, work mode (`on-site`, `hybrid`, `remote`), employment type, skill tag, and minimum salary.
3. **Job Details (`details`)**: Full role breakdown, verified employer badge, expiry countdown (`Africa/Accra`), 1-tap Save, Apply modal, and quick jump to CV Comparison.
4. **Candidate Profile (`candidate-profile`)**: Headline, Ghana location, years of experience, structured skill tags, education summary, and availability.
5. **CV Profile & Coach (`cv-profile`)**: Strictly private CV text editor, deterministic Job-vs-CV skill match & gap breakdown, and grounded STAR interview practice prompts.
6. **Saved Jobs (`saved`)**: Bookmarked jobs with expiry warnings and quick apply.
7. **Application Tracker (`applications`)**: Status pipeline (`applied`, `shortlisted`, `interviewing`, `offered`, `rejected`, `withdrawn`) with audit timestamps.
8. **Employer Dashboard (`employer-dashboard`)**: Employer verification banner, active/draft jobs, and incoming applications status updater.
9. **Post Job (`post-job`)**: Validated job creation form storing integer-pesewa salary bands; automatically saves as `draft` if employer is not yet verified.
10. **Employer Verification (`employer-verification`)**: Submit ORC/RGD registration number, TIN/business address, and HR contact for moderator review.
11. **Scam Report (`scam-report`)**: Report suspicious fee requests or impersonation for human moderator review (with safety education banner: genuine Ghana employers never charge application/medical fees).
12. **Admin Moderation (`admin`)**: Protected workspace for employer verification, job moderation, fraud report investigation, expired job cleanup, and platform settings.
