# Cloud Run Gemini API Proxy (`@ghana-apps/gemini-proxy`)

Keeps `GEMINI_API_KEY` strictly on Google Cloud Secret Manager / Cloud Run (never in frontend bundles).

## Apps Supported (16 AI-Capable Apps)
- Supported: `01-marketmate-gh`, `02-trotrolive`, `03-sikasense`, `04-rentright-gh`, `06-medfind-ghana`, `07-fixmyarea-ghana`, `08-govguide-gh`, `09-jobbridge-ghana`, `10-pricecheck-gh`, `11-artisangh`, `12-farmlink-ghana`, `14-schoollink-gh`, `15-creditbook-gh`, `17-chopmoney`, `18-floodwatch-ghana`, `20-event-contribute`.
- Refused by design (deterministic only): `05-queuegh`, `13-utilitywatch-gh`, `16-susu-manager-ghana`, `19-deliveryaddress-gh`.

## Deploy (Once Blaze & Secret Manager Are Enabled)
```bash
gcloud secrets create GEMINI_API_KEY --replication-policy="automatic"
printf '%s' "$YOUR_GEMINI_KEY" | gcloud secrets versions add GEMINI_API_KEY --data-file=-
gcloud run deploy ghana-apps-gemini-proxy \
  --source services/gemini-proxy \
  --region europe-west1 \
  --allow-unauthenticated \
  --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest" \
  --set-env-vars="ALLOWED_ORIGIN=https://al17s.github.io"
```
