import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {patchLayout} from './theme-patch.mjs';
import {patchShippingSubtotal,patchCompiledShippingTemplate,configuredShippingTemplateAssets} from './shipping-subtotal.mjs';
import {platform,app} from './platform.mjs';
import {scriptFingerprint} from './script-fingerprint.mjs';
import {verifyPublicCartAsset} from './public-asset.mjs';
const name=process.argv[2];if(!/^[a-z0-9-]+$/.test(name||''))throw Error('Usage: verify-install.mjs STORE');
const cfg=JSON.parse(fs.readFileSync(path.join(app,'stores',name+'.json'))),api=args=>platform(cfg.store,args);
const layout=api(['themes','file','get','--params',JSON.stringify({theme_id:cfg.themeId,type:'layout',location:'theme.liquid'})]).theme_file.content;
assert.equal(patchLayout(layout,cfg,cfg.enabled),layout,'Theme patch is not idempotent');
const shipping=api(['themes','file','get','--params',JSON.stringify({theme_id:cfg.themeId,type:'snippets',location:'cart_free_shipping.liquid'})]).theme_file.content;
assert.equal(patchShippingSubtotal(shipping,cfg),shipping,'Free shipping subtotal patch missing');
for(const asset of configuredShippingTemplateAssets(cfg)){
 const content=api(['themes','file','get','--params',JSON.stringify({theme_id:cfg.themeId,type:'assets',location:asset.location})]).theme_file.content;
 assert.equal(patchCompiledShippingTemplate(content,cfg,asset.sha256),content,'Compiled shipping template patch missing: '+asset.location);
}
assert.equal((layout.match(/<!-- shipping-protection:script:start -->/g)||[]).length,cfg.enabled?1:0);
assert.equal((layout.match(/<!-- shipping-protection:product:start -->/g)||[]).length,1);
if(cfg.enabled){
 const themeFile=api(['themes','file','get','--params',JSON.stringify({theme_id:cfg.themeId,type:'assets',location:cfg.asset})]).theme_file;
 assert(themeFile.remote_url,'Cart asset remote_url missing');
 const asset=themeFile.content;
 assert.equal(scriptFingerprint(asset),scriptFingerprint(fs.readFileSync(path.join(app,'.build',name,cfg.asset),'utf8')),'Live cart asset differs from verified build');
 const publicUrl=await verifyPublicCartAsset(cfg.store,cfg.asset,asset);
 const remoteUrl=new URL(themeFile.remote_url,'https://'+cfg.store);
 assert.equal(new URL(publicUrl).origin+new URL(publicUrl).pathname,remoteUrl.origin+remoteUrl.pathname,'Public cart script differs from asset remote_url');
}
const versions=api(['checkout','versions','--extension-id',cfg.extensionId]).data.extensions;
const live=versions.find(v=>v.publish_status==='published');assert(live);assert.equal(live.version,cfg.version);
for(const saved of cfg.products){
 const product=api(['products','get','--params',JSON.stringify({product_id:saved.id})]).product;
 assert(product.published);assert.equal(product.spu,saved.spu);assert(!product.requires_shipping&&!product.inventory_tracking&&!product.taxable);
 const expected=cfg.tiers.filter(t=>t.productId===product.id&&t.active!==false);assert.equal(product.variants.length,expected.length);
 assert(product.variants.every(v=>expected.some(t=>t.variantId===v.id&&t.cents===Math.round(Number(v.price)*100))));
 assert(layout.includes("product.id == '"+product.id+"'"));
}
console.log(JSON.stringify({verified:name,enabled:cfg.enabled,version:cfg.version,checkoutResource:live.resource_url,products:cfg.products.length,tiers:cfg.tiers.length,layoutReferences:cfg.enabled?1:0}));
