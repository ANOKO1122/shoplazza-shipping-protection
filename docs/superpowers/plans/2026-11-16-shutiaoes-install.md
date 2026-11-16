# shutiaoes Shipping Protection installation

Requested: install the approved Shipping Protection component, including the responsive Learn more dialog, for shutiaoes.myshoplaza.com only.

- Shop 2392762, USD; published Nova theme `359e0452-9a81-444a-9428-879afb187566`. Public domain `www.corachice.com`. Both drawer and full-cart markup were inspected before installation. This theme renders free-shipping calculations inline, so no compiled template asset overrides are required.
- Checkout extension `4017bc9b-0ab8-4378-bf22-c55d2ae79d1a`, version 1.0. Cart asset `shutiaoes-cart-protection.js`, fingerprint `57d0b3ee960dc12b`.
- Two newly provisioned products: low `c54d9f51-7e7c-42ee-8b54-ed3acd3376db`, high `7961e619-a721-442e-ae3e-4c500c947993`; 300 tiers each. All low SKUs are `SHIPPING-PROTECTION`; high SKUs are `SHIPPING-PROTECTION-HIGH`. Existing 3%, $1.98 minimum, and highest-tier cap logic is reused unchanged.
- `verify-install.mjs shutiaoes` and `verify-skus.mjs shutiaoes` passed after publication, including the public CDN asset and published checkout version.
- Existing Seel product `5a51ee6c-17cf-467b-801a-eddd370f96f9` is retained and listed as conflicting protection. Its theme app embed was disabled after backing up settings. Historical products/orders were retained.
- All 14 ongoing discounts exclude the new protection products: existing product exclusions were extended without removing previous entries; collection-based exclusions reuse the existing “优惠活动排除商品” collection `1435fc13-8d96-4757-ae9b-4a2b6da1a293`. The entitled-collection coupon cannot reach the protection products. Discount rules, rates, thresholds and dates were compared after updates; API timestamp formatting and empty extension defaults were normalized for comparison.
- Smart collections Men, new fashion, Hot Sale and Hot Sale-谷歌挑产品用 now additionally exclude the exact title Shipping Protection. Existing filter groups are retained. After publication/recalculation, both protection products belong only to the discount-exclusion collection. The theme integration also hides the two protection product cards from listings/recommendations.
- During an initial collection-membership update, the platform defaulted Men/new fashion sorting to manual. Attempts to restore the original values were rejected/ignored by the public APIs. The user restored them through the admin UI; read-back confirmed `real_sales-desc` and `published_at-desc`. The Hot Sale collections retain their original manual order.
- Registered the final manifest and product IDs in `support_protection_stores`, with installation health verified. The store already had all nine required support webhook topics. No support source code changes or service redeployment were needed.

## Backups and verification artifacts

- Theme installation backup: `.backups/shutiaoes/1794821795820`.
- Original theme settings before disabling Seel: `.backups/shutiaoes/seel-entry-1794821682923/settings_data.json`.
- Original discounts: `.backups/shutiaoes/preinstall-*`; collection/rule evidence: `.backups/shutiaoes/catalog-evidence/` and `smart-rules-*`.
- Browser captures: ignored `verification/learn-more/shutiaoes/`. Testing used anonymous carts and the platform's published-theme/checkout previews; no payment submitted.
- Desktop full cart passed opt-out preservation and modal activation, with one $1.98 protection item. Published checkout preview passed at 1440 and 390 px: image/icons, FAQ/privacy links, no horizontal overflow, preservation of the existing enabled selection and exactly one protection line. An earlier checkout check ran before the protection products were published and failed to add; the post-publication check passed.
- Desktop drawer also passed opt-out preservation and activation, confirming one $1.98 protection line. Mobile full-cart and drawer dialog captures passed image/icons, link and overflow checks. Repeated mobile cart mutation checks were not cleanly completed: the test browser recorded `net::ERR_NETWORK_CHANGED` on `/api/cart` and `/api/cart/count`, along with intermittent non-JSON responses and request failures. Do not interpret these runs as a fully passing mobile cart mutation test. No source changes were made in response to the test-environment failures.
- Browser automation was adjusted to use the known ordinary test product, wait for the theme product-form API, and dismiss the existing smart recommendation popup. No storefront popup settings were changed.
