import {storeAllowed} from '../../../catalog.mjs';
import {branding} from '../../../branding.mjs';
import {infoButtonMarkup,mountServiceDetails} from '../../../storefront/service-details.mjs';
import { extend } from 'shoplazza-extension-ui';
import { createController } from './protection.mjs';
import { config } from './config.js';
import {cartMatchesOrder,createLinkedStorage} from '../../../storefront/cart.mjs';

extend({extensionPoint:'Checkout::Reductions::RenderAfter',component:`
<section id="amao-protection" hidden style="margin:16px 0;padding:12px;border:1px solid #ddd;border-radius:8px;color:#202830;background:#fff">
 <div style="display:flex;align-items:center;gap:4px"><label style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;min-height:28px;cursor:pointer;font-size:14px;line-height:20px;min-width:0"><input id="amao-protection-toggle" type="checkbox" style="width:16px;height:16px;margin:0 2px 0 0;flex-shrink:0"><strong>${branding.name}</strong><span id="amao-protection-price" style="font-size:12px"></span></label>${infoButtonMarkup}</div>
 <p style="font-size:12px;line-height:18px;margin:6px 0 0">${branding.description}</p>
 <p id="amao-protection-status" role="status" aria-live="polite" style="font-size:12px;line-height:18px;margin:0"></p>
</section>`});

let attempts=0;
async function mount(){
 if(!storeAllowed(config,location.hostname)||!config.tiers.length)return;
 const api=window.CheckoutAPI,roots=[...document.querySelectorAll('#amao-protection')];
 if(!api||!roots.length){if(++attempts<50)setTimeout(mount,200);return;}
 const order=api.store.getOrderInfo(),orderId=order.id||order.orderId;
 if(!orderId){if(++attempts<50)setTimeout(mount,200);return;}
 const namespace=config.storageNamespace||'amao04-protection';
 let storage=sessionStorage;
 try{
  if(api.store.isCartOrder()){
   const response=await fetch((window.SHOPLAZZA?.routes?.root||'')+'/api/cart',{credentials:'same-origin',signal:AbortSignal.timeout(5000)});
   const {cart}=await response.json();
   if(cartMatchesOrder(cart,api.summary.getProductList(),true,config.tiers.map(t=>t.variantId)))storage=createLinkedStorage(localStorage,cart.identity_cart_id,`order:${orderId}`,config.storageNamespace||'amao04-protection');
  }
 }catch{
  // Do not silently auto-add when cart opt-out could not be read.
  if(api.store.isCartOrder?.())sessionStorage.setItem(`${namespace}:${orderId}`,'off');
 }
 let controller;
 try{controller=createController(api,config.tiers,storage,String(orderId),config.conflictingProductIds,namespace);}catch{return;}
 let pending=0,timer,unavailable=false;
 const toggles=roots.map(root=>root.querySelector('input'));
 roots.forEach(root=>{root.hidden=false;mountServiceDetails(root,config.policyBasis);});
 async function run(action){
  pending++;toggles.forEach(toggle=>toggle.disabled=true);
  try{
   const state=await action();unavailable=!state.quote;
   for(const root of roots){
    root.querySelector('input').checked=state.enabled;
    root.querySelector('#amao-protection-price').textContent=state.quote?`for $${(state.quote.cents/100).toFixed(2)} USD`:'';
    root.querySelector('#amao-protection-status').textContent=state.reason==='other-protection'?'This order already includes shipping protection.':state.quote?'':'Shipping protection is unavailable for this order.';
   }
  }catch(e){
   unavailable=false;
   for(const root of roots){
    root.querySelector('input').checked=api.summary.getProductList().some(i=>config.tiers.some(t=>t.variantId===i.variantId));
    root.querySelector('#amao-protection-status').textContent=e.message;
   }
  }finally{pending--;toggles.forEach(toggle=>toggle.disabled=pending>0||unavailable);}
 }
 toggles.forEach(toggle=>toggle.addEventListener('change',()=>{const checked=toggle.checked;run(()=>controller.setEnabled(checked));}));
 function schedule(){clearTimeout(timer);timer=setTimeout(()=>run(()=>controller.reconcile()),600);}
 api.store.onPricesChange(schedule);
 window.addEventListener('pageshow',schedule);
 window.addEventListener('storage',event=>{if(event.key?.startsWith(namespace+':cart:'))schedule();});
 run(()=>controller.reconcile());
}
mount();
