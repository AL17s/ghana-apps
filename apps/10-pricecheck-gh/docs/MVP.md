# MVP Scope — PriceCheck GH

## Included Screens & Routes (10)
1. **Product Search (`/`)**: Search exact staples & building materials with category/location filters and transparent median + sample size + date range cards.
2. **Product Details (`/product-details`)**: Brand overview and comparison across pack-size variants.
3. **Product Variant (`/variant`)**: Full statistical breakdown (median, average, lowest, highest, sample size `n`, observed date range, freshness badge, and IQR outlier fence).
4. **Price List (`/price-list`)**: Filterable ledger of individual community and verified-merchant observations with explicit outlier flags.
5. **Price History (`/price-history`)**: Chronological trend table showing price movement across Accra, Kumasi, Takoradi, and Tamale.
6. **Submit Price (`/submit-price`)**: Validated integer-pesewa submission form with exact variant, market/location, shop, and source type (`community` vs `merchant`).
7. **Merchant Profile (`/merchant-profile`)**: Shop details, verification badge, and dated shelf prices.
8. **Shopping List (`/shopping-list`)**: Multi-item household/project basket calculating total median, low, and high GHS estimates with per-item sample sizes and date ranges.
9. **Report Suspicious Price (`/report-price`)**: Flag suspected typos or price gouging for moderator review.
10. **Admin Moderation (`/admin`)**: Duplicate product handling, merchant verification, suspicious price moderation, category/location governance, and `moderation_actions` audit trail.
