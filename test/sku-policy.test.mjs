import test from 'node:test';
import assert from 'node:assert/strict';

const load = () => import('../scripts/sku-policy.mjs').catch(() => ({}));

test('each price band uses its own SKU without changing price or position', async () => {
 const {protectionVariantRows} = await load();
 assert.equal(typeof protectionVariantRows, 'function');
 assert.deepEqual(protectionVariantRows([198, 500], 'low'), [
  {position: 1, option1: '1.98', price: 1.98, sku: 'SHIPPING-PROTECTION'},
  {position: 2, option1: '5.00', price: 5, sku: 'SHIPPING-PROTECTION'},
 ]);
 assert.deepEqual(protectionVariantRows([718, 728], 'high'), [
  {position: 1, option1: '7.18', price: 7.18, sku: 'SHIPPING-PROTECTION-HIGH'},
  {position: 2, option1: '7.28', price: 7.28, sku: 'SHIPPING-PROTECTION-HIGH'},
 ]);
});

test('SKU audit finds blank and price-specific SKUs in existing products', async () => {
 const {auditProtectionSkus} = await load();
 assert.equal(typeof auditProtectionSkus, 'function');
 assert.deepEqual(auditProtectionSkus([
  {sku: 'SHIPPING-PROTECTION'},
  {sku: 'SHIPPING-PROTECTION-198'},
  {sku: ''},
 ], 'low'), {total: 3, matching: 1, blank: 1, other: 1});
 assert.deepEqual(auditProtectionSkus([
  {sku: 'SHIPPING-PROTECTION-HIGH'},
  {sku: 'SHIPPING-PROTECTION-HIGH'},
  {sku: 'SHIPPING-PROTECTION'},
  {sku: ''},
 ], 'high'), {total: 4, matching: 2, blank: 1, other: 1});
});

test('installation SKU gate rejects a low SKU on a high-band variant', async () => {
 const {inspectConfiguredProtectionSkus} = await load();
 assert.equal(typeof inspectConfiguredProtectionSkus, 'function');
 const products = [{id: 'low', band: 'low'}, {id: 'high', band: 'high'}];
 const tiers = products.flatMap(product => Array.from({length: 300}, (_, i) => ({productId: product.id, variantId: `${product.id}-${i}`})));
 const live = new Map(products.map(product => [product.id, {variants: Array.from({length: 300}, () => ({sku: product.band === 'low' ? 'SHIPPING-PROTECTION' : 'SHIPPING-PROTECTION-HIGH'}))}]));
 assert.equal(inspectConfiguredProtectionSkus({products, tiers}, id => live.get(id)).ok, true);
 live.get('high').variants[299].sku = 'SHIPPING-PROTECTION';
 const result = inspectConfiguredProtectionSkus({products, tiers}, id => live.get(id));
 assert.equal(result.ok, false);
 assert.equal(result.products.find(product => product.band === 'high').other, 1);
});

test('minimum-price maintenance accepts the shared SKU and legacy minimum-price suffixes', async () => {
 const {isMinimumProtectionSku} = await load();
 assert.equal(typeof isMinimumProtectionSku, 'function');
 assert.equal(isMinimumProtectionSku('SHIPPING-PROTECTION'), true);
 assert.equal(isMinimumProtectionSku('SHIPPING-PROTECTION-198'), true);
 assert.equal(isMinimumProtectionSku('SHIPPING-PROTECTION-200'), true);
 assert.equal(isMinimumProtectionSku('AMAO04-PROTECTION-198'), true);
 assert.equal(isMinimumProtectionSku('SHIPPING-PROTECTION-718'), false);
 assert.equal(isMinimumProtectionSku(''), false);
});
