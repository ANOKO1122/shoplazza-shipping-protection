import test from 'node:test';
import assert from 'node:assert/strict';
import {patchLayout,removeManaged} from '../scripts/theme-patch.mjs';
const config={asset:'test.js',products:[{id:'p1',handle:'shipping-protection-low'}]};
const layout='<head></head><body><!-- unrelated -->{{ content_for_layout }}<script src="other.js"></script></body>';
test('managed layout install is idempotent and preserves unrelated scripts',()=>{
 const first=patchLayout(layout,config);assert.equal(patchLayout(first,config),first);assert(first.includes('<script src="other.js"></script>'));assert(first.includes("product.id == 'p1'"));assert(first.includes('noindex'));assert.equal(removeManaged(first),layout);
});
test('retired product stays hidden while remaining carts are replaced',()=>{
 const guarded=patchLayout(layout,{...config,retiredProducts:[{id:'p2',handle:'shipping-protection-mid'}]});
 assert(guarded.includes("product.id == 'p2'"));
 assert(guarded.includes('/products/shipping-protection-mid'));
});
test('unsafe or incomplete layout fails closed',()=>{
 assert.throws(()=>patchLayout('<body>oops</body>',config));assert.throws(()=>patchLayout(layout,{...config,products:[{id:"bad'",handle:'bad'}]}));
});

test('disable retains listing and product purchase guards without cart script',()=>{
 const disabled=patchLayout(patchLayout(layout,config),config,false);
 assert(disabled.includes("product.id == 'p1'"));assert(disabled.includes('noindex'));
 assert(!disabled.includes('shoplaza_asset_url'));assert(disabled.includes('other.js'));
 assert.equal(patchLayout(disabled,config),patchLayout(layout,config));
});

test('cart script URL uses the release version to escape a cached missing CDN asset',()=>{
 const enabled=patchLayout(layout,{...config,version:'1.0'});
 assert.match(enabled,/test\.js' \| shoplaza_asset_url }}\?v=1\.0/);
});

test('cart script URL prefers the built asset fingerprint over checkout version',()=>{
 const enabled=patchLayout(layout,{...config,version:'1.0',assetVersion:'abc123'});
 assert.match(enabled,/test\.js' \| shoplaza_asset_url }}\?v=abc123/);
});
