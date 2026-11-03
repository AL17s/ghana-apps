# Product Specification — QueueGH

## Vision
QueueGH helps people across Ghana check crowd-reported waiting conditions at hospitals, banks, passport/DVLA/NIA offices, and utility customer centres before leaving home — while clearly separating **unofficial community reports** from **verified institution updates**.

## Roles
1. **Public User (`public_user`)**: Searches facilities, views unofficial queue estimates, report recency, confidence levels, historical day/time patterns, and official institution updates.
2. **Community Reporter (`community_reporter`)**: Signed-in user who submits two-tap queue status reports subject to a 30-minute per-facility cooldown, and saves favourite branches.
3. **Institution Operator (`institution_operator`)**: Verified staff member tied to an institution who posts official service announcements (`official_updates`).
4. **Moderator / Administrator (`moderator`, `admin`)**: Manages facility directory records, verifies institution operators, reviews conflicting/suspicious reports, and records `moderation_actions`.
