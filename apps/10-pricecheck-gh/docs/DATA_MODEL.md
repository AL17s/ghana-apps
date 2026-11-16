# Data Model — PriceCheck GH

## Firestore Collections
1. `users/{uid}`: `{ uid, email, displayName, role: 'public_user' | 'contributor' | 'merchant' | 'moderator' | 'administrator', city, createdAt, updatedAt }`
2. `products/{productId}`: `{ id, name, brand, category, status: 'active' | 'merged_duplicate' | 'archived', mergedIntoProductId?, createdAt, updatedAt }`
3. `product_variants/{variantId}`: `{ id, productId, productName, variantLabel, unitSize, barcodeOrCode, status: 'active' | 'archived', updatedAt }`
4. `locations/{locationId}`: `{ id, name, city, region, marketType: 'open_market' | 'supermarket_corridor' | 'hardware_hub', active: boolean }`
5. `merchants/{merchantId}`: `{ id, ownerUid, businessName, city, phone, verificationStatus: 'pending' | 'verified' | 'suspended', updatedAt }`
6. `shops/{shopId}`: `{ id, merchantId, shopName, locationId, landmark, updatedAt }`
7. `prices/{priceId}`: `{ id, productId, variantId, locationId, locationName, shopId?, merchantId?, submitterUid, submitterRole: 'contributor' | 'merchant', sourceType: 'community' | 'verified_merchant' | 'unverified_merchant', pricePesewas: int, observedDate: 'YYYY-MM-DD', observedAt, status: 'active' | 'flagged' | 'archived' }`
8. `price_reports/{reportId}`: `{ id, priceId, variantId, reporterUid, reason: 'typo_extreme' | 'outdated_shelf_tag' | 'wrong_pack_size' | 'fake_promo', details, status: 'open' | 'upheld_archived' | 'dismissed', createdAt, updatedAt }`
9. `moderation_actions/{actionId}`: `{ id, actorUid, actionType, targetCollection, targetId, reason, createdAt }`
