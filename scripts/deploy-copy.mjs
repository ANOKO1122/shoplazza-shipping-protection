import fs from 'node:fs';
import path from 'node:path';
import {platform, app} from './platform.mjs';
import {patchLayout} from './theme-patch.mjs';
import {branding} from '../branding.mjs';
import {scriptFingerprint} from './script-fingerprint.mjs';

const name = process.argv[2];
if (!/^[a-z0-9-]+$/.test(name || '')) throw Error('Usage: deploy-copy.mjs STORE');
const config = JSON.parse(fs.readFileSync(path.join(app, 'stores', name + '.json')));
const api = args => platform(config.store, args);
const file = (type, location) => api(['themes', 'file', 'get', '--params', JSON.stringify({theme_id: config.themeId, type, location})]).theme_file.content;
const put = (type, location, content) => api(['themes', 'file', 'update', '--params', JSON.stringify({theme_id: config.themeId}), '--data', JSON.stringify({doc: {type, location, content}})]);
const productBlock = /<!-- shipping-protection:product:start -->[\s\S]*?<!-- shipping-protection:product:end -->/;
const stage = path.join(app, '.build', name, config.asset);
if (!config.enabled || !config.extensionId || !fs.existsSync(stage)) throw Error('Push an enabled release before deploying copy');

// Read and validate every target before the first write. The live layout can only
// differ in our managed product block; unrelated theme edits are preserved.
const layout = file('layout', 'theme.liquid');
const nextLayout = patchLayout(layout, config, true);
if (!productBlock.test(layout) || layout.replace(productBlock, '') !== nextLayout.replace(productBlock, '')) throw Error('Unexpected theme layout change');
const products = config.products.map(saved => {
  const live = api(['products', 'get', '--params', JSON.stringify({product_id: saved.id})]).product;
  if (live.id !== saved.id || live.spu !== saved.spu || live.handle !== saved.handle) throw Error('Product identity mismatch');
  if (live.description && live.description !== branding.productDescription && !live.description.includes('Contact us directly for support.')) throw Error('Custom product description; review before replacing');
  return live;
});
const bundle = fs.readFileSync(stage, 'utf8');
if (!bundle.includes(branding.description)) throw Error('Built cart asset has stale copy');

put('assets', config.asset, bundle);
if (scriptFingerprint(file('assets', config.asset)) !== scriptFingerprint(bundle)) throw Error('Cart asset verification failed');
if (file('layout', 'theme.liquid') !== layout) throw Error('Theme changed concurrently; inspect before retrying');
if (nextLayout !== layout) put('layout', 'theme.liquid', nextLayout);
if (file('layout', 'theme.liquid') !== nextLayout) throw Error('Theme copy verification failed');
for (const product of products) {
  if (product.description !== branding.productDescription) api(['products', 'update', '--params', JSON.stringify({product_id: product.id}), '--data', JSON.stringify({product: {description: branding.productDescription}})]);
  const after = api(['products', 'get', '--params', JSON.stringify({product_id: product.id})]).product;
  if (after.description !== branding.productDescription) throw Error('Product description verification failed: ' + product.id);
}
api(['checkout', 'deploy', '--extension-id', config.extensionId, '--version', config.version]);
const releases = api(['checkout', 'versions', '--extension-id', config.extensionId]).data.extensions;
if (!releases.some(release => release.version === config.version && release.publish_status === 'published')) throw Error('Checkout version verification failed');
console.log(JSON.stringify({deployed: name, version: config.version, products: products.length, cartCopy: true, themeCopy: true}));
