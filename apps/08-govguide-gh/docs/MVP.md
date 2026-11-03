# MVP Scope — GovGuide GH

## Screens & Routes (11 Routes)
1. `/` — **Home & Verified Service Search**: Search verified Ghana public services by keyword or agency.
2. `/services` — **Public Services Catalogue**: Verified guides with source & `lastVerifiedDate` badges.
3. `/service/:id` — **Service Details**: Official source citation, `lastVerifiedDate`, verified requirements, statutory GHS fees (or `'not yet verified'`), step-by-step instructions, `.gov.gh` portal link, and verified offices.
4. `/fees` — **Statutory Fee Calculator**: Sum verified integer-pesewa fees across selected services without fabricating unverified tiers.
5. `/offices` — **Verified Regional Offices**: Official service centres across Greater Accra, Ashanti, Northern, Western, and Volta regions.
6. `/checklists` — **My Readiness Checklists**: Private per-user document preparation tracker (`saved_checklists`).
7. `/assistant` — **Grounded Knowledge-Base Assistant**: Strict retrieval Q&A that cites `sourceCitation` + `lastVerifiedDate` and refuses anything outside the approved verified KB.
8. `/feedback` — **Report Outdated Info**: Citizen `change_suggestions` queue for reviewers.
9. `/updates` — **Verification & Revision Log**: Public history of verified statutory updates.
10. `/admin` — **Editor & Reviewer Governance Console**: Draft/Verify/Publish workflow and citizen suggestion review.
11. `/auth` — **Authentication & Demo Role Switcher**.
