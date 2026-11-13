function cents(value) {
  const s=String(value ?? '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [a,b='']=s.split('.');
  const n=Number(a)*100+Number(b.padEnd(2,'0'));
  return Number.isSafeInteger(n)?n:null;
}
export function quote(items, tiers, currency) {
  if(currency!=='USD'||!tiers.length||tiers.some(t=>!t.variantId||!Number.isSafeInteger(t.cents)||t.cents<198)) return null;
  const ids=new Set(tiers.map(t=>t.variantId));
  const goods=items.filter(i=>!ids.has(i.variantId));
  const amounts=goods.map(i=>cents(i.finalLinePrice ?? i.linePrice));
  if(!goods.length||amounts.some(n=>n===null)) return null;
  const total=amounts.reduce((a,b)=>a+b,0);
  if(!Number.isSafeInteger(total)||total<=0) return null;
  const roundedCents=Math.floor((total*3+50)/100);
  const targetCents=roundedCents<=200?198:roundedCents;
  const available=tiers.filter(t=>t.active!==false);
  if(!available.length)return null;
  const atOrAbove=available.filter(t=>t.cents>=targetCents);
  const tier=atOrAbove.length?atOrAbove.reduce((a,b)=>b.cents<a.cents?b:a):available.reduce((a,b)=>b.cents>a.cents?b:a);
  return {...tier,targetCents,exact:tier.cents===targetCents};
}
export function createController(api,tiers,storage,orderId,conflictingProductIds=[],namespace='amao04-protection'){
  const key=`${namespace}:${orderId}`;
  const ids=new Set(tiers.map(t=>t.variantId));
  let choice=storage.getItem(key),seen=choice==='present',chain=Promise.resolve();
  const lines=()=>api.summary.getProductList().filter(i=>ids.has(i.variantId));
  const save=value=>{storage.setItem(key,value);choice=value;};
  async function remove(current){
    if(!current.length)return;
    const r=await api.order.removeLineItems({mutationSource:'shipping_protection',lineItemIds:current.map(i=>i.id)});
    if(r.state!=='success')throw new Error('Could not remove shipping protection. Please retry.');
  }
  function matchedQuote(line,q){
    let props=line.properties;
    try{if(typeof props==='string')props=JSON.parse(props);}catch{return null;}
    const actualCents=cents(line.linePrice);
    const repricedMinimum=q.cents===200&&q.targetCents===198&&actualCents===198;
    if(line.variantId!==q.variantId||Number(line.quantity)!==1||
      cents(line.finalLinePrice ?? line.linePrice)!==actualCents||
      (actualCents!==q.cents&&!repricedMinimum)||
      props?._shoplazza_bundled_product!==true||props?._shoplazza_exclude_calculation!==true)return null;
    return repricedMinimum?{...q,cents:actualCents,exact:true}:q;
  }
  async function sync(){
    const latest=storage.getItem(key);
    if(latest!==choice){choice=latest;if(latest==='on'||latest===null)seen=false;}
    const current=lines();
    if(api.summary.getProductList().some(i=>conflictingProductIds.includes(i.productId))){
      await remove(current);seen=false;return {enabled:false,quote:null,reason:'other-protection'};
    }
    // A direct deletion by the buyer is also an opt-out. Internal replacement runs atomically in this queue.
    if(seen&&!current.length&&choice!=='off')save('off');
    const q=quote(api.summary.getProductList(),tiers,api.store.getOrderInfo().currencyCode);
    if(choice==='off'||!q){await remove(current);seen=false;return {enabled:false,quote:q};}
    const retained=current.length===1&&matchedQuote(current[0],q);
    if(retained){seen=true;save('present');return {enabled:true,quote:retained};}
    await remove(current);
    const r=await api.order.addLineItems({mutationSource:'shipping_protection',lineItems:[{variantId:q.variantId,quantity:1,properties:{_shoplazza_bundled_product:true,_shoplazza_exclude_calculation:true}}]});
    if(r.state!=='success')throw new Error('Could not add shipping protection. Please retry.');
    const actual=lines();
    const added=actual.length===1&&matchedQuote(actual[0],q);
    if(!added){
      await remove(actual);seen=false;save('off');throw new Error('Shipping protection price could not be verified.');
    }
    seen=true;save('present');return {enabled:true,quote:added};
  }
  function enqueue(fn){const result=chain.then(fn);chain=result.catch(()=>{});return result;}
  return {
    reconcile:()=>enqueue(sync),
    setEnabled:enabled=>enqueue(async()=>{save(enabled?'on':'off');if(enabled)seen=false;return sync();})
  };
}
