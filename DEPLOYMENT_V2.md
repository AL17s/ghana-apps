# Ghana Apps Suite — v2 Blaze Infrastructure & Deployment Checklist

All v2 backend components are built and unit-tested locally **without activating billing**.
When you are ready to go live on the **Firebase Blaze** plan:

## 1. Cloud Run Gemini AI Proxy (`services/gemini-proxy/`)
- Holds `GEMINI_API_KEY` safely in Google Secret Manager (never embedded in browser JS bundles).
- Enforces per-app policies (`src/policy.ts`), refuses no-AI apps (`05`, `13`, `16`, `19`), enforces safety refusals (`ArtisanGH`, `GovGuide`, `MedFind`, `FloodWatch unverified`), and applies a 30 req/min rate limit.
- Deploy:
  ```bash
  gcloud secrets create GEMINI_API_KEY --replication-policy="automatic"
  printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=-
  gcloud run deploy ghana-apps-gemini-proxy \
    --source services/gemini-proxy \
    --region europe-west1 \
    --allow-unauthenticated \
    --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest" \
    --set-env-vars="ALLOWED_ORIGIN=https://al17s.github.io"
  ```
- Enable on any frontend build (GitHub Actions Variables or app `.env.local`):
  `VITE_ENABLE_AI=true` and `VITE_GEMINI_PROXY_URL=https://<your-cloud-run-url>`

## 2. Firebase Cloud Functions v2 (`functions/`)
- Includes `expireDatedRecordsDaily` (`Africa/Accra`), `syncEmployerVerificationToJobs`, `rollupLedgerBalance`, and `assignPrivilegedRole`.
- Install & deploy after upgrading your Firebase project to Blaze:
  ```bash
  cd functions && npm install && npm run build && cd ..
  firebase deploy --only functions --project <YOUR_PROJECT_ID>
  ```

## 3. Firebase Storage (`storage.rules`)
- Enforces Ghana Act 843 ownership isolation (`private-cv/{uid}`, `receipts/{ownerUid}`, `flood-photos/{uid}`, `civic-photos/{uid}`, `artisan-portfolio/{uid}`) and file MIME/size caps (`5 MB` images/PDF, `10 MB` private CVs).
- Deploy:
  ```bash
  firebase deploy --only storage --project <YOUR_PROJECT_ID>
  ```
- Enable in frontend: `VITE_ENABLE_STORAGE=true`.
