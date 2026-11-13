import test from 'node:test';
import assert from 'node:assert/strict';
import { createCartAdapter, cartMatchesOrder, createLinkedStorage } from '../storefront/cart.mjs';
import { createController } from '../extensions/amao04-protection/src/protection.mjs';
const tiers=[{variantId:'p2',cents:200},{variantId:'p3',cents:300}];
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
function fixture(){
 let cart={identity_cart_id:'c1',currency:'USD',line_items:[{id:'g',product_id:'goods',variant_id:'g1',quantity:1,final_line_price:'50.00',line_price:'50.00'}]};
 const calls=[];
 const request=async(path,method='GET',body)=>{calls.push({path,method,body});if(method==='POST')cart.line_items.push({id:'p',...body,line_price:body.variant_id==='p2'?'2.00':'3.00',final_line_price:body.variant_id==='p2'?'2.00':'3.00'});if(method==='DELETE')cart.line_items=cart.line_items.filter(x=>x.id!==body.id);return method==='POST'?{state:'success',data:{}}:{cart:structuredClone(cart)}};
 return {request,calls,get cart(){return cart}};
}
test('cart adapter adds marked minimum, reprices and respects direct deletion',async()=>{
 const f=fixture(),a=createCartAdapter(f.request,'pilot');await a.refresh();const c=createController(a.api,tiers,memory(),'cart:c1');
 await c.reconcile();assert.equal(f.cart.line_items[1].properties._shoplazza_bundled_product,true);assert.equal(f.cart.line_items[1].quantity,1);
 f.cart.line_items[0].final_line_price='100.00';await a.refresh();await c.reconcile();assert.equal(f.cart.line_items[1].variant_id,'p3');
 f.cart.line_items.splice(1);await a.refresh();assert.equal((await c.reconcile()).enabled,false);assert.equal(f.cart.line_items.length,1);
});
test('HTTP success with API error does not add or report success',async()=>{
 const f=fixture(),a=createCartAdapter(async(...args)=>args[1]==='POST'?{state:'invalid'}:f.request(...args),'pilot');await a.refresh();
 await assert.rejects(createController(a.api,tiers,memory(),'c1').reconcile());
});
test('cart link only matches cart orders with same ordinary variants and quantities',()=>{
 const f=fixture();const orderItems=[{variantId:'g1',quantity:1},{variantId:'p2',quantity:1}];
 assert.equal(cartMatchesOrder(f.cart,orderItems,true,['p2','p3']),true);
 assert.equal(cartMatchesOrder(f.cart,orderItems,false,['p2','p3']),false);
 assert.equal(cartMatchesOrder(f.cart,[{variantId:'g1',quantity:2}],true,[]),false);
});
test('linked intent crosses surfaces without treating absent checkout line as deletion',async()=>{
 const m=memory(),cart=createLinkedStorage(m,'c1','cart'),checkout=createLinkedStorage(m,'c1','order:o1');
 cart.setItem('x','present');assert.equal(checkout.getItem('x'),null);
 cart.setItem('x','off');assert.equal(checkout.getItem('x'),'off');
 checkout.setItem('x','on');assert.equal(cart.getItem('x'),'on');
 checkout.setItem('x','present');assert.equal(cart.getItem('x'),'on');
 assert.equal(createLinkedStorage(m,'c2','cart').getItem('x'),null);
});
test('existing controller reads a newer cross-page optout and explicit optin',async()=>{
 const f=fixture(),m=memory(),a=createCartAdapter(f.request,'pilot');await a.refresh();
 const c=createController(a.api,tiers,createLinkedStorage(m,'c1','cart'),'c1');await c.reconcile();
 const other=createLinkedStorage(m,'c1','order:o1');other.setItem('x','off');await c.reconcile();assert.equal(f.cart.line_items.length,1);
 other.setItem('x','on');await c.reconcile();assert.equal(f.cart.line_items.length,2);
});
test('disabled goods omitted from checkout do not lose cart opt-out linkage',()=>{
 const f=fixture();f.cart.line_items.push({variant_id:'unavailable',quantity:1,disabled:true});
 assert.equal(cartMatchesOrder(f.cart,[{variantId:'g1',quantity:1}],true,[]),true);
});
test('empty cart reset invalidates older checkout state without revision rollback',()=>{
 const m=memory(),cart=createLinkedStorage(m,'c1','cart'),checkout=createLinkedStorage(m,'c1','order:o1');
 checkout.setItem('x','off');checkout.setItem('x','on');checkout.setItem('x','present');
 cart.reset();assert.equal(checkout.getItem('x'),null);
 cart.setItem('x','off');assert.equal(checkout.getItem('x'),'off');
});
test('repeated empty cart notifications do not repeatedly change shared revision',()=>{
 const m=memory(),cart=createLinkedStorage(m,'c1','cart');cart.reset();const before=m.getItem('amao04-protection:cart:c1');cart.reset();assert.equal(m.getItem('amao04-protection:cart:c1'),before);
});

test('opted-out cart refreshes its quote without writing protection after quantity changes',async()=>{
 const f=fixture(),a=createCartAdapter(f.request,'pilot'),m=memory();await a.refresh();
 const c=createController(a.api,tiers,m,'cart:c1');await c.setEnabled(false);
 f.calls.length=0;f.cart.line_items[0].quantity=2;f.cart.line_items[0].final_line_price='100.00';
 for(let i=0;i<3;i++){
  await a.refresh();const state=await c.reconcile();
  assert.equal(state.enabled,false);assert.equal(state.quote.cents,300);
 }
 assert.ok(f.calls.every(call=>call.method==='GET'));
 assert.equal(f.cart.line_items.length,1);
});
