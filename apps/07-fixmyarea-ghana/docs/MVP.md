# MVP Scope — FixMyArea Ghana

## Screens & Routes (12 Routes)
1. `/` — **Home**: Civic summary stats, quick category launcher, and recent open hazards (approximate location only).
2. `/report` — **Report Problem**: Guided issue submission with category, approximate location, description, and optional `https://` photo link.
3. `/categories` — **Category Selection**: Browse civic categories and responsible Ghana agencies.
4. `/locations` — **Location & Assembly Directory**: Filter issues by MMDA (AMA, KMA, TMA, LaNMMA, STMA).
5. `/nearby` — **Nearby Open Reports**: Search & filter open neighbourhood issues before filing duplicates.
6. `/issue/:id` — **Report Details**: Approximate public location, photo link, community support count, and official `status_updates` history (zero reporter identity).
7. `/support` — **Support Existing Report**: Upvote open community priorities (`support_votes`).
8. `/my-reports` — **My Reports**: Private list of issues reported by the signed-in resident.
9. `/timeline` — **Status Timeline**: Public chronological feed of municipal status updates.
10. `/municipal` — **Municipal Dashboard**: Authorized municipal/moderator status transition workflow & agency assignment.
11. `/admin` — **Admin & Moderation**: Category/agency governance and `moderation_actions` audit trail.
12. `/auth` — **Authentication & Demo Role Switcher**: Email/Password + Google Sign-In and demo role testing.
