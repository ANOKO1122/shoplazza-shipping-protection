# natie1 Shipping Protection installation

Installed the approved responsive Learn more component on natie1.myshoplaza.com only. Shop 2337210 uses USD and public domain www.msbabe.com. Published Nova theme bac075f0-a120-4653-8367-3bb2cff2a879 currently selects the full cart page. The full-cart/drawer hosts and inline free-shipping calculation were inspected; no compiled template asset overrides were required.

- Checkout extension de14aaf7-199b-4283-a522-571b8a4a139b, version 1.0; storefront asset natie1-cart-protection.js, fingerprint a15943a6f3b56e0e.
- Low product db6eff2e-1180-4580-afb7-293b330d6cf0 and high product 22e9667c-9b6f-4ddb-8d8e-e3288f2a64cc: 300 tiers each with SHIPPING-PROTECTION and SHIPPING-PROTECTION-HIGH SKUs respectively. Existing 3%, $1.98 minimum and highest-tier cap logic is unchanged.
- Disabled the old Seel theme embed after backup and concurrency checking. Its historical product 707b06c0-770a-43ac-a47e-08926ae96ec2 is retained as a conflicting protection product.
- Updated the pre-existing disabled support_protection_stores row, which had no products/manifest and an installer-path error, with the verified final manifest. It is enabled and healthy; fulfillment_enabled remains false. Reset the protection sync cursor and verified all nine required webhook topics (11 total webhooks present). No support source changes or deployment were needed.

## Discounts and collections

All 11 ongoing activities were examined. The automatic product discount explicitly excludes both new products while retaining the original three exclusions; its other settings were compared after updating. Three discount codes apply only to named collections. The new products initially entered NEW IN and Best selling, so their complete original smart rules were retrieved read-only through products collections list with an IDs filter and backed up. Dedicated asynchronous rule updates appended an AND condition excluding the exact title Shipping Protection. Read-back preserved created_at-desc and real_sales-desc respectively. After recalculation, both products had no collection memberships, so neither qualifies for the three collection-based codes.

Seven percentage codes target the whole order. The platform rejected selection=exclude with 422 on the first attempted update; these seven codes were left unchanged. Protection lines already carry _shoplazza_exclude_calculation=true and _shoplazza_bundled_product=true. The platform documents the former as excluding the line from discount, shipping and tax calculation: https://www.shoplazza.dev/docs/app/use-cases/checkout/modify-order-at-checkout . Live published-checkout preview tests applied VIP60 and VIP5: a $29.99 ordinary item became $12.00 and $28.49 respectively, while the single protection line remained $1.98 with both markers intact. This verifies exclusion behavior without changing order-discount semantics.

README now records how to retrieve complete smart rules through the list endpoint, avoiding ordinary collection updates that can reset sorting. No collection sorting was changed during this installation.

## Verification

verify-skus.mjs natie1 passed for both 300-variant products. verify-install.mjs natie1 passed after publication, including the public asset, managed theme integration, published checkout version, product settings and all 600 tiers. Final discount/membership checks confirmed one explicit exclusion activity, three nonmatching collection activities and seven order-level activities covered by line properties.

Desktop and mobile (390 px) full-cart checks passed modal opt-out preservation and activation, with exactly one $1.98 protection line. The mobile run explicitly started its dialog check with protection disabled, verified that Continue without protection kept it disabled, then enabled it through Protect my order and read back the cart. Published checkout preview passed at 1440 and 390 pixels: image/icons, FAQ/privacy links, no dialog horizontal overflow, enabled-selection preservation and one $1.98 line. Anonymous carts and previews were used; no payment was submitted. Initial browser attempts saw intermittent network errors, and mobile cart attempts were obstructed by existing recommendation/promotion overlays; automation was adjusted to close the recommendation, gift and subscription popups and hide the platform preview toolbar, using their existing controls without changing storefront settings. The final mobile run passed despite earlier transient network failures.

## Backups

- Theme: .backups/natie1/1794825696227
- Original Seel embed settings: .backups/natie1/seel-entry-1794825689249
- Original discounts and comparison evidence: .backups/natie1/discounts-*
- Full original smart rules and asynchronous update responses: .backups/natie1/smart-rules-1794825805106
- Prior support registration and final status: .backups/natie1/support-registration.json
- Browser captures: ignored verification/learn-more/natie1/
