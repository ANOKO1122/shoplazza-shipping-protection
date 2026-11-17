import test from 'node:test';
import assert from 'node:assert/strict';
import {highTierCents,storeAllowed} from '../catalog.mjs';
import {createCartAdapter,createLinkedStorage} from '../storefront/cart.mjs';
import {quote,createController} from '../extensions/amao04-protection/src/protection.mjs';

test('one high product fills 300 price slots with one-cent then ten-cent steps',()=>{
 const values=highTierCents();
 assert.equal(values.length,300);
 assert.deepEqual(values.slice(0,3),[500,501,502]);
 assert(values.includes(599)&&values.includes(600)&&values.includes(699)&&values.includes(700));
 assert.deepEqual(values.slice(201,204),[708,718,728]);
 assert.equal(values.at(-1),1688);
 const tiers=values.map(cents=>({cents,variantId:'high'+cents,productId:'high'}));
 assert.equal(quote([{linePrice:'167.00'}],tiers,'USD').cents,501);
 assert.deepEqual([quote([{linePrice:'239.33'}],tiers,'USD').cents,quote([{linePrice:'239.33'}],tiers,'USD').productId],[718,'high']);
 assert.equal(quote([{linePrice:'242.67'}],tiers,'USD').cents,728);
 assert.equal(quote([{linePrice:'238.67'}],tiers,'USD').cents,718);
 assert.equal(quote([{linePrice:'1000.00'}],tiers,'USD').cents,1688);
 assert.equal(quote([{variantId:'retired',linePrice:'7.20'},{linePrice:'238.67'}],[...tiers,{variantId:'retired',productId:'mid',cents:720,active:false}],'USD').cents,718);
});
test('enabled protection keeps running after a custom domain change',()=>{
 const config={store:'a.myshoplaza.com',hostnames:['a.myshoplaza.com','www.a.com'],enabled:true};
 assert.equal(storeAllowed(config,'www.a.com'),true);
 assert.equal(storeAllowed(config,'www.new-domain.com'),true);
 assert.equal(storeAllowed({enabled:true},'www.new-domain.com'),true);
 assert.equal(storeAllowed({enabled:true}),true);
});
test('protection requires explicit enablement regardless of domain',()=>{
 for(const enabled of [false,undefined,null,'true',1]){
  const config={store:'a.myshoplaza.com',hostnames:['www.a.com'],enabled};
  assert.equal(storeAllowed(config,'www.a.com'),false);
  assert.equal(storeAllowed(config,'www.new-domain.com'),false);
 }
});
test('high tier cart mutation uses its own product ID',async()=>{
 const bodies=[];const cart={identity_cart_id:'cart',currency:'USD',line_items:[]};
 const a=createCartAdapter(async(path,method='GET',body)=>{if(method==='POST')bodies.push(body);return {cart,state:'success'}},'low',[{variantId:'vh',productId:'high',cents:600}]);
 await a.refresh();await a.api.order.addLineItems({lineItems:[{variantId:'vh',quantity:1}]});assert.equal(bodies[0].product_id,'high');
});
test('retired protection in a cart is replaced by an active rounded-up tier',async()=>{
 const tiers=[{variantId:'legacy',productId:'mid',cents:710,active:false},{variantId:'current',productId:'high',cents:718}];
 let items=[{id:'goods',variantId:'goods',linePrice:'237.00'},{id:'legacy-line',variantId:'legacy',linePrice:'7.10',quantity:1}];
 const api={summary:{getProductList:()=>items},store:{getOrderInfo:()=>({currencyCode:'USD'})},order:{
  removeLineItems:async({lineItemIds})=>{items=items.filter(item=>!lineItemIds.includes(item.id));return {state:'success'};},
  addLineItems:async({lineItems})=>{items.push({id:'new-line',...lineItems[0],linePrice:'7.18'});return {state:'success'};}
 }};
 const storage={getItem:()=>null,setItem:()=>{}};
 const result=await createController(api,tiers,storage,'order').reconcile();
 assert.equal(result.enabled,true);
 assert.deepEqual(items.map(item=>item.variantId),['goods','current']);
});
test('store namespaces isolate identical cart IDs, legacy namespace stays compatible',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 createLinkedStorage(storage,'c','cart','shop-a').setItem('','off');
 assert.equal(createLinkedStorage(storage,'c','cart','shop-b').getItem(''),null);
 createLinkedStorage(storage,'c','cart').setItem('','off');assert(map.has('amao04-protection:cart:c'));
});
test('standalone unmarked protection is removed without adding another protection',async()=>{
 let items=[{id:'p',variantId:'vh',productId:'high',linePrice:'6.00',quantity:1}];let adds=0;
 const api={summary:{getProductList:()=>items},store:{getOrderInfo:()=>({currencyCode:'USD'})},order:{removeLineItems:async()=>{items=[];return {state:'success'}},addLineItems:async()=>{adds++;return {state:'success'}}}};
 const c=createController(api,[{variantId:'vh',cents:600}],{getItem:()=>null,setItem:()=>{}},'o');
 assert.equal((await c.reconcile()).enabled,false);assert.equal(items.length,0);assert.equal(adds,0);
});
