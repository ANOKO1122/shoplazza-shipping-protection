import test from 'node:test';
import assert from 'node:assert/strict';

const load = () => import('../scripts/sku-policy.mjs').catch(() => ({}));

test('every protection price tier uses one SKU without changing its price or position', async () => {
 const {protectionVariantRows} = await load();
 assert.equal(typeof protectionVariantRows, 'function');
 assert.deepEqual(protectionVariantRows([198, 500, 718]), [
  {position: 1, option1: '1.98', price: 1.98, sku: 'SHIPPING-PROTECTION'},
  {position: 2, option1: '5.00', price: 5, sku: 'SHIPPING-PROTECTION'},
  {position: 3, option1: '7.18', price: 7.18, sku: 'SHIPPING-PROTECTION'},
 ]);
});

test('SKU audit finds blank and price-specific SKUs in existing products', async () => {
 const {auditProtectionSkus} = await load();
 assert.equal(typeof auditProtectionSkus, 'function');
 assert.deepEqual(auditProtectionSkus([
  {sku: 'SHIPPING-PROTECTION'},
  {sku: 'SHIPPING-PROTECTION-198'},
  {sku: ''},
 ]), {total: 3, matching: 1, blank: 1, other: 1});
});

test('installation SKU gate rejects one missing variant among two 300-tier products', async () => {
 const {inspectConfiguredProtectionSkus} = await load();
 assert.equal(typeof inspectConfiguredProtectionSkus, 'function');
 const products = [{id: 'low', band: 'low'}, {id: 'high', band: 'high'}];
 const tiers = products.flatMap(product => Array.from({length: 300}, (_, i) => ({productId: product.id, variantId: `${product.id}-${i}`})));
 const live = new Map(products.map(product => [product.id, {variants: Array.from({length: 300}, () => ({sku: 'SHIPPING-PROTECTION'}))}]));
 assert.equal(inspectConfiguredProtectionSkus({products, tiers}, id => live.get(id)).ok, true);
 live.get('high').variants[299].sku = '';
 const result = inspectConfiguredProtectionSkus({products, tiers}, id => live.get(id));
 assert.equal(result.ok, false);
 assert.equal(result.products.find(product => product.band === 'high').blank, 1);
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
