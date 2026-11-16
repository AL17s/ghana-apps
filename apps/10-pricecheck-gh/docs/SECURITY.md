# Security & Spark Plan Architecture — PriceCheck GH

## Access Control & Data Integrity Matrix
- **`users/{uid}`**: Self-registration permits `'public_user'`, `'contributor'`, or `'merchant'` only. Self-assignment of `'moderator'` or `'administrator'` is blocked in `firestore.rules`.
- **`products`, `product_variants`, `locations`**: Publicly readable (`read: if true`); write-protected to `moderator` and `administrator`.
- **`merchants/{merchantId}` & `shops/{shopId}`**: Publicly readable; merchant owner can register `'pending'` profile and manage their own shop, while ONLY `moderator`/`administrator` can set `verificationStatus == 'verified'`.
- **`prices/{priceId}`**:
  - Publicly readable when `status in ['active', 'flagged']`.
  - Creating a price requires a signed-in user (`submitterUid == request.auth.uid`), integer `pricePesewas > 0 && pricePesewas <= 100_000_000`, `status == 'active'`, and prevents spoofing `sourceType == 'verified_merchant'` unless the referenced `merchants/{merchantId}` is owned by `request.auth.uid` AND has `verificationStatus == 'verified'`.
  - Price history is immutable to ordinary users (`update` restricted to `moderator`/`administrator` for moderation status changes; `delete: if false`).
- **`price_reports` & `moderation_actions`**: Reporters can file `'open'` reports; only `moderator`/`administrator` can resolve reports and append `moderation_actions`.
