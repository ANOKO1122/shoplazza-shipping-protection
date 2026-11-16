# newgg Shipping Protection installation

Installed the approved component and responsive Learn more dialog on newgg.myshoplaza.com only. Shop 293714 uses USD, public domain www.suniquee.com, and published Nova theme ebb7fba0-c409-4134-aa0e-abaaa84fd778 with a cart drawer. The existing drawer/full-cart markup and inline free-shipping calculation were inspected; no compiled template overrides were needed.

- Checkout extension eebb0de7-c86d-4770-bd2f-2bce693c5e28, version 1.0; storefront asset newgg-cart-protection.js.
- Low product 4a5e89bc-ff04-47da-9475-21128fc4d7ab and high product 20f86f8a-47c9-401c-b40a-e14e11c03f7f: 300 tiers each, verified SHIPPING-PROTECTION and SHIPPING-PROTECTION-HIGH SKUs respectively. Existing 3%, $1.98 minimum and highest-tier cap logic is unchanged.
- Extended all 14 ongoing discounts (13 codes and one automatic activity) to exclude both products. Original exclusions, discount rules, thresholds and dates were retained and compared after each update, allowing the known API timestamp-format and empty-extension defaults. No collection configuration or sorting was modified. A post-publication membership check found neither product in a collection.
- Disabled the old Seel theme embed after backup and concurrency checking. Retained its historical product 267f59df-2532-43cc-9d68-480e612223bb as a conflicting product in the manifest.
- Registered the final manifest in support_protection_stores, enabled with healthy installation status; fulfillment_enabled remains false. Reset the protection sync cursor and verified all nine required support webhooks. No support source changes or deployment were needed.

## Verification and limitations

verify-skus.mjs newgg passed for both 300-variant products. verify-install.mjs newgg passed after publication, including the public storefront asset, theme integration, published checkout version, product settings and all 600 price tiers.

Browser checks used anonymous carts and the published-theme/checkout previews without submitting payment. Desktop drawer and full-cart checks passed opt-out preservation and modal activation with exactly one $1.98 protection item. Mobile full-cart checks passed dialog rendering, links, preservation and a single $1.98 line; that run began its dialog check with protection enabled, so it does not independently prove mobile opt-out. Checkout preview passed at 1440 and 390 pixels with an enabled selection, working dialog buttons, one $1.98 line, image/icons, FAQ/privacy links and no dialog horizontal overflow.

Mobile drawer rendering was captured and checked. Its first run reached the final cart read but fetch failed; the repeat received HTTP 429 from /api/cart, so mobile drawer mutation verification remains incomplete. An initial checkout activation attempt also failed; a subsequent checkout run passed with protection already enabled. These are recorded as limits, not fully passing mobile activation coverage. No implementation changes were made in response to these test failures.

## Backups

- Theme: .backups/newgg/1794825171618
- Seel settings: .backups/newgg/seel-entry-1794825152806
- Discounts: .backups/newgg/discounts-1794825135970
- Browser captures: ignored verification/learn-more/newgg/

The initial installation attempt was blocked by missing write scopes and made no live changes. After the user granted permissions, product, collection, price-rule and theme write scopes were confirmed before continuing.
