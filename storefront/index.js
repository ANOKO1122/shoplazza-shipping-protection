import {storeAllowed,protectionProductIds} from '../catalog.mjs';
import {branding} from '../branding.mjs';
import {config} from '../extensions/amao04-protection/src/config.js';
import {createController} from '../extensions/amao04-protection/src/protection.mjs';
import {createCartAdapter,createLinkedStorage} from './cart.mjs';
import {infoButtonMarkup,mountServiceDetails} from './service-details.mjs';

if(storeAllowed(config,location.hostname)&&!window.__amaoProtectionCart&&!location.pathname.includes('/checkout')){
 window.__amaoProtectionCart=true;
 const root=(window.SHOPLAZZA?.routes?.root||'').replace(/\/$/,'');
 const request=async(path,method='GET',body)=>{
  const csrf=document.cookie.split('; ').find(x=>x.startsWith('CSRF-TOKEN='))?.slice(11);
  const response=await fetch(root+path,{method,credentials:'same-origin',headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':decodeURIComponent(csrf)}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Could not update shipping protection. Please retry.');
  return response.json();
 };
 const productIds=new Set(protectionProductIds(config));
 const namespace=config.storageNamespace||'amao04-protection';
 const adapter=createCartAdapter(request,config.productId,config.tiers);
 const disabledButtons=new Map();
 const mountedWidgets=new WeakMap();
 const liveWidgets=new Set();
 let controller,linked,cartId,chain=Promise.resolve(),timer,state,intended,pending=0,busy=0,queuedRefresh;
 const widgets=()=>[...document.querySelectorAll('[data-amao-cart-protection]')];
 function paint(){
  for(const button of document.querySelectorAll('button[role="checkout"],button[data-track="checkout-submit,click"]')){
   if(busy>0){if(!disabledButtons.has(button))disabledButtons.set(button,button.disabled);button.disabled=true;}
   else if(disabledButtons.has(button)){button.disabled=disabledButtons.get(button);disabledButtons.delete(button);}
  }
  for(const widget of widgets()){
   widget.hidden=!adapter.cart?.line_items.some(x=>!productIds.has(x.product_id));
   const input=widget.querySelector('input');input.checked=pending>0&&intended!==undefined?intended:!!state?.enabled;input.disabled=busy>0||(!state?.quote&&!state?.error);
   widget.querySelector('[data-price]').textContent=state?.quote?`for $${(state.quote.cents/100).toFixed(2)} USD`:'';
   widget.querySelector('[role=status]').textContent=state?.error|| (state?.reason==='other-protection'?'This cart already includes shipping protection.':!state?.quote?'Shipping protection is unavailable for this cart.':'');
  }
 }
 function mount(){
  for(const section of liveWidgets){if(!section.isConnected){section.__protectionInfoCleanup?.();liveWidgets.delete(section);}}
  for(const cart of document.querySelectorAll('spz-cart')){
   const popup=cart.closest('#cart-popup');
   const fullPage=cart.closest('#cart-wrapper');
   const drawer=cart.closest('#cart-drawer');
   const novaDrawer=cart.closest('#cart-drawer-modal');
   const novaFull=config.themeFamily==='nova'&&cart.id==='cart-render';
   const targets=novaDrawer?[novaDrawer.querySelector('#cart-drawer-summary-sticky-compensation-container')]
    :novaFull?[document.querySelector('#cart-subtotal-outer-container .cart-subtotal-content')]
    :popup?[popup.querySelector('#cart-popup-summary-wrapper .cart-summary-checkout')]
    :fullPage?[fullPage.querySelector('#cart-summary-sticky')]
    :drawer?[...drawer.querySelectorAll('#cart-drawer-summary-normal, #cart-drawer-summary-sticky')]
    :[];
   const hosts=targets.filter(Boolean);
   // Keep ownership tied to the cart, even when its widget lives outside the item list.
   const mounted=mountedWidgets.get(cart)||[];
   if(mounted.length&&mounted.every(section=>section.isConnected)&&(!hosts.length||mounted.every(section=>hosts.includes(section.parentElement))))continue;
   mounted.forEach(section=>{section.__protectionInfoCleanup?.();liveWidgets.delete(section);section.remove();});
   const sections=[];
   for(const host of hosts.length?hosts:[null]){
    const section=document.createElement('section');section.dataset.amaoCartProtection='';section.hidden=true;section.style.cssText='margin:0 0 12px;padding:12px;border:1px solid #ddd;border-radius:8px;color:#202830;background:#fff';
    section.innerHTML=`<div style="display:flex;align-items:center;gap:4px"><label style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-height:28px;cursor:pointer;font-size:14px;line-height:20px;min-width:0"><input type="checkbox" style="width:16px;height:16px;margin:0 2px 0 0;flex-shrink:0"><strong>${branding.name}</strong> <span data-price style="font-size:12px"></span></label>${infoButtonMarkup}</div><p style="font-size:12px;line-height:18px;margin:6px 0 0">${branding.description}</p><p role="status" aria-live="polite" style="font-size:12px;line-height:18px;margin:0"></p>`;
    section.querySelector('input').addEventListener('change',event=>run(event.target.checked));
    if(novaDrawer)section.style.cssText+=';margin:8px 16px;flex-shrink:0';
    if(host)host.prepend(section);else cart.after(section);
    section.__protectionInfoCleanup=mountServiceDetails(section,config.policyBasis);
    liveWidgets.add(section);
    sections.push(section);
   }
   mountedWidgets.set(cart,sections);
  }
  paint();
 }
 async function refreshTheme(){
  if(!window.SPZ?.whenApiDefined)return;
  await Promise.all([...document.querySelectorAll('spz-cart')].map(async el=>{const api=await SPZ.whenApiDefined(el);await api.render();}));
  const bubble=document.getElementById('cart-count-bubble');if(bubble){const api=await SPZ.whenApiDefined(bubble);api.rerender({data:adapter.cart});}
 }
 function run(choice){
  const explicit=typeof choice==='boolean';
  if(!explicit&&queuedRefresh)return queuedRefresh;
  if(explicit){clearTimeout(timer);intended=choice;}
  // A settled opt-out only needs a quiet read/quote refresh. Keep checkout usable.
  let blocking=explicit||!state||state.enabled||!!state.error;
  if(blocking)busy++;
  const block=()=>{if(!blocking){blocking=true;busy++;paint();}};
  pending++;paint();
  const job=chain.then(async()=>{
   if(!explicit){
    queuedRefresh=undefined;
    // An earlier queued cancellation may already have made this a read-only refresh.
    if(blocking&&state&&!state.enabled&&!state.error){blocking=false;busy--;paint();}
   }
   await adapter.refresh();
   if(!adapter.cart.identity_cart_id)return;
   if(cartId!==adapter.cart.identity_cart_id){cartId=adapter.cart.identity_cart_id;linked=createLinkedStorage(localStorage,cartId,'cart',namespace);controller=createController(adapter.api,config.tiers,linked,`cart:${cartId}`,config.conflictingProductIds);}
   if(!adapter.cart.line_items.length){linked.reset();controller=createController(adapter.api,config.tiers,linked,`cart:${cartId}`,config.conflictingProductIds);}
   // A newer choice from another page or a newly present protection line can require a write.
   if(linked.getItem()!=='off'||adapter.cart.line_items.some(x=>productIds.has(x.product_id)))block();
   state=explicit?await controller.setEnabled(choice):await controller.reconcile();
  }).catch(error=>{state={...state,error:error.message,enabled:adapter.cart?.line_items.some(x=>productIds.has(x.product_id))};}).finally(async()=>{
   if(adapter.consumeChanged())await refreshTheme().catch(()=>{});
   pending--;if(blocking)busy--;if(!pending)intended=undefined;mount();paint();
  });chain=job;if(!explicit)queuedRefresh=job;return job;
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(()=>run(),250);}
 for(const event of ['dj.addToCart','dj.cartChange'])document.addEventListener(event,schedule);
 window.addEventListener('pageshow',event=>{if(event.persisted)schedule();});window.addEventListener('focus',schedule);
 window.addEventListener('storage',e=>{if(e.key?.startsWith(namespace+':cart:'))schedule();});
 let mountFrame;
 const observer=new MutationObserver(records=>{
  if(records.some(r=>!r.target.closest?.('[data-amao-cart-protection]'))){
   if(!mountFrame)mountFrame=requestAnimationFrame(()=>{mountFrame=undefined;mount();});
  }
 });
 observer.observe(document.documentElement,{childList:true,subtree:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{mount();run();},{once:true});else{mount();run();}
}
