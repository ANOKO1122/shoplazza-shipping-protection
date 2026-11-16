# Shipping Protection Learn More Implementation Plan

Goal: Deliver a visual responsive Learn more dialog and a public privacy page, deployed only to amao04.
Architecture: Keep existing pricing, policy copy, legacy popover exports and checkbox handlers. Replace the storefront/checkout details mount with a shared isolated native dialog. Serve generated hero and privacy page from the existing support public host.
Tech stack: JavaScript modules, native dialog, scoped shadow DOM styles, existing Node tests and Playwright browser checks, Express static pages.
Spec: User's 2026-11-16 instruction and supplied Seel screenshot; proceed directly with implementation and amao04 rollout.

Constraints: Do not change request windows, fee logic, catalog, discounts or other stores. Existing FAQ URL is https://us-seel.com/protection/help. Enabling protection must use the existing checkbox handler. Secondary action only closes, preserving selection. Support changes committed as ANOKO1122 and pushed to anoko; repos remain separate.

Review focus: mobile height/scroll and focus restoration; disabled/pending toggle; duplicate activation; cart rerender cleanup; valid public links and generated image on checkout.

- [x] Add browser tests for opening, focus/escape/backdrop, preserve-selection close, one-way enabling, disabled state, remount cleanup, live price, desktop/mobile overflow.
- [x] Implement shared dialog in storefront/learn-more.mjs and storefront/learn-more-styles.mjs, retain original timing helpers, expose Learn more in both entry points.
- [x] Generate and publish parcel hero; create support-system/public/protection-privacy.html using verified service data practices and existing help CSS.
- [x] Run component suite, support suite/build, browser verification and independent review.
- [x] Commit repositories separately, deploy support assets and install amao04 only with backup, then verify live storefront and checkout.


## Delivery evidence

- Shared widget: 58/58 unit tests; browser tests at 1440, 390 and 320 px pass (one-way activation, preserving state, Escape/backdrop, keyboard focus, live price, disabled state, cleanup and overflow).
- Support system: 501 backend tests passed, 22 environment-dependent tests skipped, 47 frontend tests passed; frontend security check and production build passed.
- Independent code/UI review: ship, no material blocking findings. Read-only reviewer checked both repositories and desktop/mobile captures.
- Support commit `36823ac`, author ANOKO1122, pushed to `anoko/main`. Image rebuilt and support service restarted; nginx syntax checked and reloaded. Public privacy, FAQ and image returned HTTP 200; unrelated admin path remains HTTP 404.
- Only amao04 installed, version 1.15, asset fingerprint 223d748fbe0ad562. Backup `.backups/amao04/1794818060964`. `verify-install.mjs amao04` passed, including published checkout resource.
- Browser verified actual cart via the current published theme's platform preview at 1440/390 px and published checkout extension preview at 1440/390 px. Both CTA paths pass; checkout protection quantity is one. Public privacy page has no horizontal overflow at either width. The normal custom-domain entry presented a Cloudflare challenge to automation, so platform preview was used for browser checks.
- Screenshots retained locally in ignored `verification/learn-more/`. No payment submitted. No other store installed. Existing request times, fee rules, SKU/catalog and discount setup unchanged. User confirmed keeping the name without a registered mark.
