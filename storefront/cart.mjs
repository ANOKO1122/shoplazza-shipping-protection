export function normalizeCartLine(line) {
 return {...line,productId:line.product_id,variantId:line.variant_id,linePrice:line.line_price,finalLinePrice:line.final_line_price};
}
export function cartMatchesOrder(cart,items,isCartOrder,protectionIds){
 if(!isCartOrder||!cart?.identity_cart_id)return false;
 const ids=new Set(protectionIds);
 const signature=lines=>JSON.stringify(lines.filter(x=>!ids.has(x.variantId)).map(x=>[x.variantId,Number(x.quantity)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
 const goods=(cart.line_items||[]).filter(x=>!x.disabled).map(normalizeCartLine);
 return goods.some(x=>!ids.has(x.variantId))&&signature(goods)===signature(items);
}
// Surface-local presence detects direct deletion. Only explicit choices cross pages.
export function createLinkedStorage(storage,cartId,surface,namespace='amao04-protection'){
 const base=`${namespace}:cart:${cartId}`,key=`${base}:${surface}`;
 const read=k=>{try{return JSON.parse(storage.getItem(k));}catch{return null;}};
 return {
  getItem(){const pref=read(base),local=read(key);return pref&&pref.revision>(local?.revision||0)?pref.choice:local?.choice??pref?.choice??null;},
  setItem(_key,choice){let pref=read(base);if(choice==='on'||choice==='off'){pref={choice,revision:(pref?.revision||0)+1};storage.setItem(base,JSON.stringify(pref));}storage.setItem(key,JSON.stringify({choice,revision:pref?.revision||0}));},
  reset(){const pref=read(base);if(pref?.choice===null){storage.removeItem(key);return;}storage.setItem(base,JSON.stringify({choice:null,revision:(pref?.revision||0)+1}));storage.removeItem(key);}
 };
}
export function createCartAdapter(request,productId,tiers=[]){
 let cart=null,changed=false;
 async function refresh(){const result=await request('/api/cart');if(!Array.isArray(result.cart?.line_items))throw Error('Could not load shipping protection. Please retry.');cart=result.cart;return cart;}
 async function mutate(path,method,body){const result=await request(path,method,body);if(result.state!==undefined&&!['success','0',0].includes(result.state))throw Error('Could not update shipping protection. Please retry.');if(!result.cart&&result.state===undefined)throw Error('Invalid cart response.');changed=true;await refresh();return {state:'success'};}
 return {refresh,get cart(){return cart;},consumeChanged(){const value=changed;changed=false;return value;},api:{
  summary:{getProductList:()=>cart.line_items.filter(x=>!x.disabled).map(normalizeCartLine)},
  store:{getOrderInfo:()=>({id:cart.identity_cart_id,currencyCode:cart.currency})},
  order:{
   addLineItems:async({lineItems})=>{for(const line of lineItems)await mutate('/api/cart','POST',{product_id:tiers.find(t=>t.variantId===line.variantId)?.productId||productId,variant_id:line.variantId,quantity:line.quantity,properties:line.properties,refer_info:{source:'add_to_cart'}});return {state:'success'};},
   removeLineItems:async({lineItemIds})=>{for(const id of lineItemIds){const line=cart.line_items.find(x=>x.id===id);if(line)await mutate(`/api/cart/${encodeURIComponent(line.variant_id)}`,'DELETE',{id:line.id,product_id:line.product_id,variant_id:line.variant_id});}return {state:'success'};}
  }
 }};
}
