import test from 'node:test';
import assert from 'node:assert/strict';

const load=()=>import('../scripts/public-asset.mjs').catch(()=>null);
const source='window.shippingProtectionLoaded=true;';
const page='<!-- shipping-protection:script:start --><script src="//static.staticdj.com/themes/sheraer-cart-protection-abc.js?v=1.0" defer></script><!-- shipping-protection:script:end -->';

test('public installation check reads the rendered asset and checks its actual JavaScript',async()=>{
 const verify=(await load())?.verifyPublicCartAsset;
 assert.equal(typeof verify,'function','Public cart asset verification must exist');
 const requested=[];
 const fetcher=async url=>{
  requested.push(String(url));
  return new Response(requested.length===1?page:source,{status:200,headers:{'content-type':requested.length===1?'text/html':'application/javascript'}});
 };
 const url=await verify('sheraer.myshoplaza.com','sheraer-cart-protection.js',source,fetcher);
 assert.equal(url,'https://static.staticdj.com/themes/sheraer-cart-protection-abc.js?v=1.0');
 assert.deepEqual(requested,['https://sheraer.myshoplaza.com/cart?preview_theme_id=1',url]);
});

test('public installation check rejects a cart script that the CDN returns as 404',async()=>{
 const verify=(await load())?.verifyPublicCartAsset;
 assert.equal(typeof verify,'function','Public cart asset verification must exist');
 let requests=0;
 const fetcher=async()=>new Response(++requests%2===1?page:'',{status:requests%2===1?200:404});
 await assert.rejects(verify('sheraer.myshoplaza.com','sheraer-cart-protection.js',source,fetcher,async()=>{}),/cart script.*404/i);
});

test('public installation check retries a CDN asset that is still propagating',async()=>{
 const verify=(await load())?.verifyPublicCartAsset;
 let requests=0,waits=0;
 const fetcher=async()=>{
  requests++;
  if(requests%2===1)return new Response(page,{status:200});
  return new Response(requests===2?'':source,{status:requests===2?404:200});
 };
 await verify('sheraer.myshoplaza.com','sheraer-cart-protection.js',source,fetcher,async()=>{waits++;});
 assert.equal(requests,4);
 assert.equal(waits,1);
});
