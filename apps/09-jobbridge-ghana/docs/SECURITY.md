# Security & Spark Plan Architecture — JobBridge Ghana

## Role & Ownership Matrix
- **`users/{uid}`**: Self-registration restricted to `'candidate'` or `'employer'`. Self-escalation to `'moderator'` or `'administrator'` is blocked in `firestore.rules`.
- **`cv_records/{uid}`**: **Private to candidate ONLY** (`request.auth.uid == uid`). Even moderators, employers, and administrators are denied read/write access to raw CV workspaces.
- **`employers/{employerId}` & `verification_records/{id}`**: Employers can create `'pending'` profiles and submit verification requests, but ONLY `moderator` or `administrator` can set `verificationStatus == 'verified'`.
- **`jobs/{jobId}`**: Publicly readable ONLY when `resource.data.status == 'published' && resource.data.employerVerified == true`. Employers can publish a job ONLY if their `employers/{employerId}` document currently has `verificationStatus == 'verified'`.
- **`fraud_reports/{reportId}`**: Any signed-in user can create a `'pending_review'` report; readable only by the reporter and `moderator`/`administrator`. Reports never automatically label or mutate an employer document.

## AI Key Safety
- `VITE_ENABLE_AI=false` by default. No Gemini API key is placed in client code; deterministic skill matching and STAR interview question generation power the MVP safely on Spark.
