import test from 'node:test';import assert from 'node:assert/strict';
import {shippingSubtotal,patchShippingSubtotal} from '../scripts/shipping-subtotal.mjs';
test('protection does not bring a $77 goods cart over $79 free shipping threshold',()=>{
 assert.equal(shippingSubtotal({total_price:'79.31',line_items:[{product_id:'goods',final_line_price:'77.00'},{product_id:'service',final_line_price:'2.31'}]},['service']),77);
});
test('discounted merchandise and nonservice charges retain native subtotal',()=>{
 assert.equal(shippingSubtotal({total_price:'63.99',line_items:[{product_id:'goods',final_line_price:'61.99'},{product_id:'service',final_line_price:'2.00'}]},['service']),61.99);
 assert.equal(shippingSubtotal({total_price:'61.99',line_items:[{product_id:'goods',final_line_price:'61.99'}]},['service']),61.99);
});
test('theme snippet patch is idempotent and preserves surrounding content',()=>{
 const cfg={themeFamily:'nova',products:[{id:'service'}]},source='before\nvar total_price = data.total_price;\nafter';
 const first=patchShippingSubtotal(source,cfg);assert.equal(patchShippingSubtotal(first,cfg),first);assert(first.startsWith('before'));assert(first.endsWith('after'));assert.throws(()=>patchShippingSubtotal('unknown template',cfg));
});
