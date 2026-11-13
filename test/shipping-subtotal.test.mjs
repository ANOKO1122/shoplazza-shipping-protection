import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as shipping from '../scripts/shipping-subtotal.mjs';
const {shippingSubtotal,patchShippingSubtotal,patchCompiledShippingTemplate,configuredShippingTemplateAssets}=shipping;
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
test('compiled Nova template excludes the protection fee in both free shipping calculations',()=>{
 assert.equal(typeof patchCompiledShippingTemplate,'function');
 const cfg={themeFamily:'nova',products:[{id:'service'}]};
 const source='first\nvar total_price = data.total_price;\nmiddle\nvar total_price = data.total_price;\nlast';
 const baseline=createHash('sha256').update(source).digest('hex');
 const patched=patchCompiledShippingTemplate(source,cfg,baseline);
 const blocks=[...patched.matchAll(/\/\* shipping-protection:shipping-base:start \*\/([\s\S]*?)\/\* shipping-protection:shipping-base:end \*\//g)];
 assert.equal(blocks.length,2);
 const data={total_price:'79.31',line_items:[{product_id:'goods',final_line_price:'77.00'},{product_id:'service',final_line_price:'2.31'}]};
 for(const block of blocks)assert.equal(new Function('data',`${block[1]}; return total_price;`)(data),77);
 assert.equal(patchCompiledShippingTemplate(patched,cfg,baseline),patched);
 assert(patched.startsWith('first\n'));assert(patched.endsWith('\nlast'));
});
test('compiled Nova template rejects source drift and missing calculations',()=>{
 const cfg={themeFamily:'nova',products:[{id:'service'}]};
 const source='var total_price = data.total_price;\nvar total_price = data.total_price;';
 const baseline=createHash('sha256').update(source).digest('hex');
 assert.throws(()=>patchCompiledShippingTemplate(source+'\nchanged',cfg,baseline),/changed|drift/i);
 assert.throws(()=>patchCompiledShippingTemplate(source.split('\n')[0],cfg,baseline),/calculation|anchor|template/i);
});
test('compiled template assets are opt-in and require two safe distinct locations',()=>{
 assert.equal(typeof configuredShippingTemplateAssets,'function');
 assert.deepEqual(configuredShippingTemplateAssets({themeFamily:'hero'}),[]);
 const assets=[{location:'cart_page_render_template.tpl',sha256:'a'.repeat(64)},{location:'cart_drawer_render_template.tpl',sha256:'b'.repeat(64)}];
 assert.deepEqual(configuredShippingTemplateAssets({themeFamily:'nova',freeShippingTemplateAssets:assets}),assets);
 assert.throws(()=>configuredShippingTemplateAssets({themeFamily:'nova',freeShippingTemplateAssets:assets.slice(0,1)}));
 assert.throws(()=>configuredShippingTemplateAssets({themeFamily:'nova',freeShippingTemplateAssets:[assets[0],assets[0]]}));
 assert.throws(()=>configuredShippingTemplateAssets({themeFamily:'nova',freeShippingTemplateAssets:[{...assets[0],location:'../outside.tpl'},assets[1]]}));
 assert.throws(()=>configuredShippingTemplateAssets({themeFamily:'nova',freeShippingTemplateAssets:[{...assets[0],sha256:'bad'},assets[1]]}));
});
