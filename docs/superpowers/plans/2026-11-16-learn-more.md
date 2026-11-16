# Shipping Protection Learn More Implementation Plan

Goal: Deliver a visual responsive Learn more dialog and a public privacy page, deployed only to amao04.
Architecture: Keep existing pricing, policy copy, legacy popover exports and checkbox handlers. Replace the storefront/checkout details mount with a shared isolated native dialog. Serve generated hero and privacy page from the existing support public host.
Tech stack: JavaScript modules, native dialog, scoped shadow DOM styles, existing Node tests and Playwright browser checks, Express static pages.
Spec: User's 2026-11-16 instruction and supplied Seel screenshot; proceed directly with implementation and amao04 rollout.

Constraints: Do not change request windows, fee logic, catalog, discounts or other stores. Existing FAQ URL is https://us-seel.com/protection/help. Enabling protection must use the existing checkbox handler. Secondary action only closes, preserving selection. Support changes committed as ANOKO1122 and pushed to anoko; repos remain separate.

Review focus: mobile height/scroll and focus restoration; disabled/pending toggle; duplicate activation; cart rerender cleanup; valid public links and generated image on checkout.

- [ ] Add browser tests for opening, focus/escape/backdrop, preserve-selection close, one-way enabling, disabled state, remount cleanup, live price, desktop/mobile overflow.
- [ ] Implement shared dialog in storefront/learn-more.mjs and storefront/learn-more-styles.mjs, retain original timing helpers, expose Learn more in both entry points.
- [ ] Generate and publish parcel hero; create support-system/public/protection/privacy.html using verified service data practices and existing help CSS.
- [ ] Run component suite, support suite/build, browser verification and independent review.
- [ ] Commit repositories separately, deploy support assets and install amao04 only with backup, then verify live storefront and checkout.
