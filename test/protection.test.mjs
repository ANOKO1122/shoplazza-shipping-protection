import test from 'node:test';
import assert from 'node:assert/strict';
import { lowTierCents, highTierCents } from '../catalog.mjs';
import { quote, createController } from '../extensions/amao04-protection/src/protection.mjs';
const tiers=[{variantId:'p2',cents:198},{variantId:'p3',cents:300}];
const goods=(amount)=>({variantId:'goods',finalLinePrice:amount,linePrice:'100.00'});
test('1.98 minimum applies through a rounded 2.00 target; higher prices use existing tiers',()=>{
 const low=lowTierCents();
 const available=[...low,...highTierCents()].map(cents=>({variantId:'p'+cents,cents}));
 assert.equal(low.length,300);
 assert.deepEqual(low.slice(0,3),[198,201,202]);
 assert.equal(low.at(-1),499);
 assert.equal(quote([goods('50.00')],available,'USD').cents,198);
 assert.equal(quote([goods('66.67')],available,'USD').cents,198);
 assert.equal(quote([goods('66.84')],available,'USD').cents,201);
 assert.equal(quote([goods('83.50')],available,'USD').cents,251);
 assert.equal(quote([goods('238.67')],available,'USD').cents,718);
});
test('minimum, percentage, cent rounding and exclusion of protection',()=>{
 assert.equal(quote([goods('50.00')],tiers,'USD').targetCents,198);
 assert.equal(quote([goods('83.50')],tiers,'USD').targetCents,251);
 assert.equal(quote([goods('100.00'),{variantId:'p2',finalLinePrice:'2.00'}],tiers,'USD').targetCents,300);
});
test('zero discounted price, no goods and invalid currency fail closed; high targets use the top tier',()=>{
 for(const [items,currency] of [[[goods('0.00')],'USD'],[[],'USD'],[[goods('50.00')],'EUR'],[[goods('NaN')],'USD']]) assert.equal(quote(items,tiers,currency),null);
 assert.equal(quote([goods('101.00')],tiers,'USD').cents,300);
});
function fixture(failRemoval=false){
 let items=[goods('50.00')]; let additions=0;let stored=null;
 const api={summary:{getProductList:()=>items},store:{getPrices:()=>({totalPrice:'50.00'}),getOrderInfo:()=>({id:'order1',currencyCode:'USD'})},order:{
  addLineItems:async({lineItems})=>{additions++;items.push({id:'line',...lineItems[0],linePrice:lineItems[0].variantId==='p2'?'1.98':'3.00'});return {state:'success'};},
  removeLineItems:async()=>{if(failRemoval)return {state:'error'};items=items.filter(i=>i.variantId==='goods');return {state:'success'};}
 }};
 const storage={getItem:()=>stored,setItem:(_,v)=>{stored=v}};
 return {api,storage,items:()=>items,additions:()=>additions};
}
test('legacy 2.00 tier keeps a verified 1.98 line and displays its actual price',async()=>{
 const f=fixture(),legacyTiers=[{variantId:'p2',cents:200},{variantId:'p3',cents:300}];
 const c=createController(f.api,legacyTiers,f.storage,'order1');
 const added=await c.reconcile();
 assert.equal(added.enabled,true);
 assert.equal(added.quote.cents,198);
 assert.equal(f.items().length,2);
 assert.equal(f.storage.getItem(),'present');
 const retained=await c.reconcile();
 assert.equal(retained.quote.cents,198);
 assert.equal(f.items().length,2);
 assert.equal(f.additions(),1);
 assert.equal(f.storage.getItem(),'present');
});
test('legacy 2.00 tier still rejects a 1.99 actual line',async()=>{
 const f=fixture(),legacyTiers=[{variantId:'p2',cents:200},{variantId:'p3',cents:300}];
 f.api.order.addLineItems=async({lineItems})=>{f.items().push({id:'bad',...lineItems[0],linePrice:'1.99'});return {state:'success'};};
 await assert.rejects(createController(f.api,legacyTiers,f.storage,'order1').reconcile(),/price could not be verified/);
 assert.equal(f.items().length,1);
 assert.equal(f.storage.getItem(),'off');
});
test('initial automatic add is single, cancellation persists across controller recreation',async()=>{
 const f=fixture();let c=createController(f.api,tiers,f.storage,'order1');
 await Promise.all([c.reconcile(),c.reconcile()]);assert.equal(f.additions(),1);
 await c.setEnabled(false);assert.equal(f.items().length,1);
 c=createController(f.api,tiers,f.storage,'order1');await c.reconcile();assert.equal(f.additions(),1);
});
test('failed removal never adds a replacement',async()=>{
 const f=fixture(true);const c=createController(f.api,tiers,f.storage,'order1');await c.reconcile();
 f.items()[0].finalLinePrice='100.00';await assert.rejects(c.reconcile());assert.equal(f.additions(),1);
});

test('discount changes replace tier and external deletion remains opted out',async()=>{
 const f=fixture();const c=createController(f.api,tiers,f.storage,'order1');await c.reconcile();
 f.items()[0].finalLinePrice='100.00';await c.reconcile();
 assert.equal(f.items()[1].variantId,'p3');assert.equal(f.items().length,2);
 f.items().splice(1);await c.reconcile();assert.equal(f.additions(),2);
});
test('failed add never reports enabled',async()=>{
 const f=fixture();f.api.order.addLineItems=async()=>({state:'error'});
 const c=createController(f.api,tiers,f.storage,'order1');await assert.rejects(c.reconcile());
 assert.equal(f.items().length,1);
});
test('incorrect actual fee is removed instead of being reported successful',async()=>{
 const f=fixture();f.api.order.addLineItems=async({lineItems})=>{f.items().push({id:'bad',...lineItems[0],linePrice:'1.00'});return {state:'success'};};
 const c=createController(f.api,tiers,f.storage,'order1');await assert.rejects(c.reconcile());assert.equal(f.items().length,1);
});
test('deletion between page loads does not auto-add again',async()=>{
 const f=fixture();await createController(f.api,tiers,f.storage,'order1').reconcile();
 f.items().splice(1);await createController(f.api,tiers,f.storage,'order1').reconcile();
 assert.equal(f.additions(),1);
});
test('discounted existing protection is replaced with correctly marked fee',async()=>{
 const f=fixture();f.items().push({id:'unmarked',variantId:'p2',quantity:1,linePrice:'2.00',finalLinePrice:'1.00'});
 await createController(f.api,tiers,f.storage,'order1').reconcile();
 assert.equal(f.additions(),1);assert.equal(f.items()[1].properties._shoplazza_exclude_calculation,true);
});
test('existing Seel protection prevents double charging',async()=>{
 const f=fixture();f.items().push({id:'seel',productId:'seel-product',variantId:'seel',quantity:1,linePrice:'1.28'});
 const c=createController(f.api,tiers,f.storage,'order1',['seel-product']);
 const result=await c.reconcile();assert.equal(f.additions(),0);assert.equal(result.reason,'other-protection');
});
