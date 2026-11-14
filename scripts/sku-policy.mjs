export const PROTECTION_SKU = 'SHIPPING-PROTECTION';

export function isMinimumProtectionSku(sku) {
 return sku === PROTECTION_SKU || (typeof sku === 'string' && /-(?:198|200)$/.test(sku));
}

export function protectionVariantRows(cents) {
 return cents.map((amount, index) => ({
  position: index + 1,
  option1: (amount / 100).toFixed(2),
  price: amount / 100,
  sku: PROTECTION_SKU,
 }));
}

export function auditProtectionSkus(variants) {
 const result = {total: variants.length, matching: 0, blank: 0, other: 0};
 for (const variant of variants) {
  if (variant.sku === PROTECTION_SKU) result.matching++;
  else if (!variant.sku) result.blank++;
  else result.other++;
 }
 return result;
}

export function inspectConfiguredProtectionSkus(config, getProduct) {
 const products = (config.products || []).map(({id, band}) => {
  const product = getProduct(id);
  const audit = auditProtectionSkus(product.variants || []);
  const expected = (config.tiers || []).filter(t => t.productId === id && t.active !== false).length;
  return {band, productId: id, expected, ...audit, ok: expected === 300 && audit.total === expected && audit.matching === expected};
 });
 return {ok: products.length === 2 && products.every(product => product.ok), products};
}
