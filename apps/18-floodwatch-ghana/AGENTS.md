# AGENTS.md — FloodWatch Ghana Permanent Engineering Rules

## 1. Ghana Context
- Currency: GHS (integer pesewas for any future field, formatted via `formatGHS`).
- Timezone: `Africa/Accra` (`GMT+0`) across all flood report timestamps, recency decay, water-receded updates, and emergency advisories.
- Sample data: Authentic Accra/Kumasi/Takoradi flood corridors (Circle Odawna, Kaneshie First Light, Tema Motorway Underpass, Weija Barrier, Kasoa Bridge, Ahinsan Kumasi) and NADMO / Ghana National Fire Service / Police / Ambulance emergency contacts. Zero lorem ipsum.
- Mobile-first: Designed for `360px–430px` Android browsers during heavy rains with low-bandwidth lists and `>= 44px` touch targets.

## 2. Security & Spark Free-Tier Discipline
- Git, Firebase Authentication (Email/Password + Google Sign-In), and Cloud Firestore Standard only. Never enable Blaze, Cloud Functions, Cloud Run, Firebase Storage, SMS/Phone Auth, or paid mapping APIs.
- No secrets in Git; `.env.example` only.
- Enforce `https://` photo links only (`photo_links`), per-user confirmation uniqueness (`community_confirmations`), and moderator/authority gating in `firestore.rules`.

## 3. FloodWatch Ghana Specific Rules (NON-NEGOTIABLE)
1. **NOT AN EMERGENCY SERVICE**: Show clearly on the main screen (`/`), persistent notice banner, and `/emergency` that **FloodWatch Ghana is NOT an emergency service**, with direct clickable tel links to verified official Ghana emergency numbers (`112` National Emergency / NADMO, `192` Fire Service, `191` Police, `193` Ambulance).
2. **Time-Decay Confidence**: Reports decay deterministically in confidence over time (`computeDecayedConfidence`: half-life 3 hours; `FRESH <= 2h`, `DECAYING 2h–6h`, `STALE > 6h`, or `RECEDED` when water-receded confirmations dominate).
3. **Unverified AI / Image Assessments**: `VITE_ENABLE_AI=false` by default; any AI or uploaded image severity assessment is strictly labelled **`unverified`** until confirmed by community or verified authority data.
