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

test('new cart asset without a remote URL gets a same-content update before publication',async()=>{
 const ensure=(await load())?.ensureCartAssetRemoteUrl;
 assert.equal(typeof ensure,'function');
 const file={content:source,remote_url:null};let updates=0;
 const remoteUrl='//static.staticdj.com/themes/drakvex-cart-protection-abc.js';
 const result=ensure(true,source,()=>({...file}),content=>{assert.equal(content,source);updates++;file.remote_url=remoteUrl;});
 assert.equal(result,remoteUrl);
 assert.equal(updates,1);
});

test('cart asset recovery refuses changed content and never updates an existing asset',async()=>{
 const ensure=(await load())?.ensureCartAssetRemoteUrl;
 assert.equal(typeof ensure,'function');
 let updates=0;const update=()=>{updates++;};
 assert.throws(()=>ensure(true,source,()=>({content:'changed',remote_url:null}),update),/changed/i);
 assert.throws(()=>ensure(false,source,()=>({content:source,remote_url:null}),update),/remote.url/i);
 assert.throws(()=>ensure(true,source,()=>({content:source,remote_url:null}),update),/remote.url/i);
 assert.equal(updates,1);
 const url='//static.staticdj.com/themes/drakvex-cart-protection-abc.js';
 assert.equal(ensure(false,source,()=>({content:source,remote_url:url}),update),url);
 assert.equal(updates,1);
});
