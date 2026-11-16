# Approved Learn more rollout: sheraer and drakvex

User approved the amao04 dialog and requested the same component on these two stores. No component source or support-system changes were required. Both stores now publish checkout version 1.1 and the matching cart bundle.

| Store | Cart asset version | Theme backup |
| --- | --- | --- |
| sheraer | 100c8deee3306b8f | .backups/sheraer/1794820189897 |
| drakvex | 33507df1dc96db32 | .backups/drakvex/1794820260782 |

- Both installer preflights passed. Existing theme integrations were backed up before deployment.
- drakvex: `node scripts/verify-install.mjs drakvex` passed, including public cart asset, theme integration, published checkout version, and both products with 600 total tiers.
- drakvex actual cart passed at 1440 and 390 px through the published theme preview: image/icons and links render, the dialog has no horizontal overflow, secondary action preserves opt-out, primary action enables protection, and the cart contains exactly one $1.98 protection item. The browser check reloads the cart after resizing to dismiss the theme's smart-cart overlay and waits for the asynchronous cart update to settle.
- sheraer: deployment and publication completed, but the installer's final public-page check encountered the store password page. Read-only backend/CDN verification separately passed: theme patch idempotence, one integration marker, local/build/theme/CDN script fingerprints, modal/link presence, published checkout version, both products, all 600 tier prices and their SKUs. Both storefront and official checkout preview redirect to the password page, so browser interaction testing is unavailable. Store access settings were preserved.
- drakvex checkout preview passed desktop (1440 px) and mobile (390 px) checks: dialog image/icons, FAQ/privacy URLs, no horizontal overflow, both actions preserving the existing enabled selection, and one protection line at $1.98. A prior attempt to remove protection on the platform's fixed preview order returned its existing update error; activation from an unprotected checkout was not verified there.
- FAQ, privacy page and shared image returned HTTP 200. Screenshots remain in ignored `verification/learn-more/drakvex/`.
- Changes are limited to the two store version/asset-version records and this deployment evidence. Support repository remains clean. Fee rules, existing timing copy and store access configuration are unchanged.
