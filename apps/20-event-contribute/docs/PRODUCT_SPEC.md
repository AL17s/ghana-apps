# Product Specification — EventContribute

## Vision
Give Ghanaian families, funeral planning committees, churches, wedding committees, old student year groups, and town development unions a dignified, transparent ledger that separates **promised pledges** from **received contributions** and reconciles every cedi of event expenses.

## Roles
1. **Event Owner (`owner`)**: Family head / committee chair; creates event, assigns treasurers and organisers, manages settings, and oversees full reconciliation.
2. **Treasurer (`treasurer`)**: Finance secretary; records pledges, received *nsawa*/harvest contributions, payment references, vendor expenses, reversals, and publishes committee reports.
3. **Organiser (`organiser`)**: Protocol/welfare officer; adds family/group members, logs promised pledges, and posts event announcements.
4. **Member Viewer (`viewer`)**: Family/church/year-group member; views transparent dashboard, announcements, pledges, contributions, expenses, and reports.
5. **Platform Administrator (`admin`)**: Moderates platform support requests and platform audit trail without viewing private family/church ledgers.

## Core Capabilities
- Event creation with category (`FUNERAL_THANKSGIVING`, `CHURCH_HARVEST`, `WEDDING_DOWRY`, `OLD_STUDENTS_REUNION`, `COMMUNITY_DEVELOPMENT`), default member levy, and target budget.
- Member & committee organiser roster with family branch / fellowship tags.
- Separate append-only `pledges` and `contributions` ledgers (supporting both registered members and walk-in sympathisers).
- Append-only `payments` log and `expenses` ledger with vendor & receipt tracking.
- Respectful appreciation and gentle pledge reminder wording generator.
