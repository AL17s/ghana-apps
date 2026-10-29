# Roadmap — MarketMate GH

## MVP (v1.0 — Current Free Spark Release)
- Complete 18-screen mobile-first PWA for Ghanaian merchants
- Derived stock from `inventory_transactions` & low-stock alerts
- Multi-item POS sales with immutable price & cost snapshots
- Shop expenses, customer Credit Book, partial debt payments, and supplier directory
- Daily, weekly, and monthly revenue, gross profit estimate, and best-seller reports
- Role-based access (`owner`, `manager`, `staff`, platform `admin`) + GEB Business Assistant interface (deterministic default + mock AI provider)

## Next Version Recommendations (Requires Approval Before Enabling Paid Services)
- **Live Gemini GEB Proxy**: Deploy lightweight Cloud Run / Cloud Functions endpoint holding `GEMINI_API_KEY` in Secret Manager to phrase deterministic metrics in natural Twi/Pidgin/English.
- **Barcode Camera Scanner & Bluetooth 58mm Receipt Printer**: WebUSB / WebBluetooth support for provision shops and pharmacies.
- **Paystack / Hubtel MoMo Reconciliation Webhook**: Optional automated Mobile Money payment confirmation.
