# ArtisanGH — Roadmap

1. In-app messages between customer and professional (`messages` collection with participant-only rules).
2. Photos of the problem and of finished work (needs Firebase Storage, which needs the paid plan, or external links).
3. Mobile Money payment records (record only, never holding money).
4. Server-side AI category suggestion behind `ProblemClassifierService`, still calling `classifyProblem` first so the safety refusal cannot be bypassed.
5. Per-customer quote limits and notifications (need Cloud Functions).
