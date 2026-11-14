import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {lowTierCents} from '../catalog.mjs';
import {app,platform,storeToken} from './platform.mjs';
import {PROTECTION_SKU,isMinimumProtectionSku} from './sku-policy.mjs';

const [name,action='check']=process.argv.slice(2);
if(!/^[a-z0-9-]+$/.test(name||'')||!['check','--apply'].includes(action))throw Error('Usage: reprice-minimum.mjs STORE [--apply]');
const config=JSON.parse(fs.readFileSync(path.join(app,'stores',name+'.json'),'utf8'));
const low=config.products.find(product=>product.band==='low');
const tier=config.tiers.find(t=>t.productId===low?.id&&t.cents===198&&t.active!==false);
if(!low||!tier)throw Error('Missing 1.98 low-price tier in store manifest');
const get=()=>platform(config.store,['products','get','--params',JSON.stringify({product_id:low.id})]).product;
function verify(product,minimum){
 assert.equal(product.id,low.id);
 assert.equal(product.spu,low.spu);
 assert.equal(product.variants.length,300);
 const expectedIds=config.tiers.filter(t=>t.productId===low.id&&t.active!==false).map(t=>t.variantId).sort();
 assert.deepEqual(product.variants.map(v=>v.id).sort(),expectedIds);
 const variant=product.variants.find(v=>v.id===tier.variantId);
 assert(variant,'Configured minimum variant is missing');
 assert.equal(Math.round(Number(variant.price)*100),minimum);
 const prices=product.variants.map(v=>Math.round(Number(v.price)*100)).sort((a,b)=>a-b);
 assert.deepEqual(prices,[minimum,...lowTierCents().slice(1)]);
 return variant;
}
const before=get();
const current=before.variants.find(v=>v.id===tier.variantId);
if(!current||![198,200].includes(Math.round(Number(current.price)*100)))throw Error('Unexpected minimum variant price');
verify(before,Math.round(Number(current.price)*100));
async function updateVariant(fields){
 const token=storeToken(config.store);
 const response=await fetch(`https://${config.store}/openapi/2026-07/variants/${tier.variantId}`,{
  method:'PUT',headers:{'Access-Token':token,'Content-Type':'application/json','Accept':'application/json'},
  body:JSON.stringify({variant:{price:1.98,...fields}}),signal:AbortSignal.timeout(30000)
 });
 const result=await response.json();
 if(!response.ok||result.code!=='Success')throw Error(`Variant update failed: HTTP ${response.status}, ${String(result.code||'unknown')}: ${String(result.message||'')}`);
}
let after=before;
if(action==='--apply'){
 if(!['2.00','1.98'].includes(current.option1)||!isMinimumProtectionSku(current.sku))throw Error('Unexpected minimum variant option or SKU');
 if(Math.round(Number(current.price)*100)===200){
  // The variant API rejects 1.98 as an option until the parent option list contains it.
  await updateVariant({});
  after=get();verify(after,198);
 }
 const live=after.variants.find(v=>v.id===tier.variantId);
 if(live.option1==='2.00'){
  const args=['products','+set-variants','--id',low.id,'--rename','Protection fee:2.00=1.98'];
  const preview=platform(config.store,[...args,'--dry-run']);
  assert.equal(preview.summary?.kept,300);
  assert.equal(preview.summary?.created,0);
  assert.equal(preview.summary?.deleted,0);
  const planned=preview.requests?.find(request=>request.method==='PUT')?.data?.product;
  assert.equal(planned?.variants?.length,300);
  assert.deepEqual(planned.variants.map(v=>v.id).sort(),after.variants.map(v=>v.id).sort());
  const oldById=new Map(after.variants.map(v=>[v.id,v]));
  for(const v of planned.variants){
   const old=oldById.get(v.id);
   assert.deepEqual(Object.keys(v).sort(),['id','option1']);
   assert.equal(v.option1,v.id===tier.variantId?'1.98':old.option1);
  }
  assert(planned.options?.[0]?.values?.includes('1.98'));
  assert(!planned.options?.[0]?.values?.includes('2.00'));
  platform(config.store,args);
  const updated=get();verify(updated,198);
  for(const v of updated.variants){
   const old=oldById.get(v.id);
   assert.equal(Math.round(Number(v.price)*100),Math.round(Number(old.price)*100));
   assert.equal(v.sku,old.sku);
  }
  assert.equal(Boolean(updated.published),Boolean(after.published));
  after=updated;
 }
 const renamed=after.variants.find(v=>v.id===tier.variantId);
 if(renamed.sku!==PROTECTION_SKU){
  await updateVariant({sku:PROTECTION_SKU});
  after=get();verify(after,198);
 }
}
const variant=verify(after,action==='--apply'?198:Math.round(Number(current.price)*100));
if(Math.round(Number(variant.price)*100)===198){
 assert.equal(variant.option1,'1.98');
 if(action==='--apply')assert.equal(variant.sku,PROTECTION_SKU);
 else assert(isMinimumProtectionSku(variant.sku));
 assert(after.options?.[0]?.values?.includes('1.98'));
 assert(!after.options?.[0]?.values?.includes('2.00'));
}
console.log(JSON.stringify({store:config.store,productId:low.id,variantId:tier.variantId,priceCents:Math.round(Number(variant.price)*100),applied:action==='--apply'}));
