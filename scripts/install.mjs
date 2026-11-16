import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {platform,app} from './platform.mjs';
import {planRelease} from './release.mjs';
import {patchShippingSubtotal,patchCompiledShippingTemplate,configuredShippingTemplateAssets} from './shipping-subtotal.mjs';
import {patchLayout} from './theme-patch.mjs';
import {ensureCartAssetRemoteUrl,verifyPublicCartAsset} from './public-asset.mjs';
import {lowTierCents,highTierCents} from '../catalog.mjs';
import {inspectConfiguredProtectionSkus} from './sku-policy.mjs';
const [name,action='preflight',option]=process.argv.slice(2);
if(!/^[a-z0-9-]+$/.test(name||'')||!['preflight','build','push','install','disable'].includes(action)||(option&&!(action==='install'&&option==='--no-backup')))throw Error('Usage: install.mjs STORE preflight|build|push|install|disable [--no-backup]');
const file=path.join(app,'stores',name+'.json'),config=JSON.parse(fs.readFileSync(file));
const stage=path.join(app,'.build',name),save=()=>fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');
const api=(args)=>platform(config.store,args,stage);
async function makeBuild(enabled=config.enabled){
 fs.mkdirSync(stage,{recursive:true});
 for(const entry of ['storefront','extensions','branding.mjs','catalog.mjs','package.json'])fs.cpSync(path.join(app,entry),path.join(stage,entry),{recursive:true});
 if(!fs.existsSync(path.join(stage,'node_modules')))fs.symlinkSync(path.join(app,'node_modules'),path.join(stage,'node_modules'),'dir');
 // JSONB reorders object keys; keep the published tier representation stable.
 const publicConfig={store:config.store,hostnames:config.hostnames,enabled,storageNamespace:config.storageNamespace,productId:config.productId,tiers:config.tiers.map(({variantId,productId,cents,active})=>({variantId,productId,cents,...(active===false?{active:false}:{})})),conflictingProductIds:config.conflictingProductIds,themeFamily:config.themeFamily,policyBasis:config.policyBasis};
 fs.writeFileSync(path.join(stage,'extensions/amao04-protection/src/config.js'),'export const config='+JSON.stringify(publicConfig)+';\n');
 fs.writeFileSync(path.join(stage,'extensions/amao04-protection/extension.json'),JSON.stringify({deleteTarget:[],extensionDescription:'Optional merchant shipping protection',extensionId:config.extensionId,extensionName:name+'-shipping-protection',placeholder:{},templateName:'checkout',themeName:'',version:config.version},null,2));
 // The installer may run inside another application's directory and tsconfig.
 await build({entryPoints:[path.join(stage,'storefront/index.js')],bundle:true,format:'iife',target:'es2020',tsconfigRaw:{},outfile:path.join(stage,config.asset)});
 // The storefront asset changes independently of the checkout extension release.
 config.assetVersion=createHash('sha256').update(fs.readFileSync(path.join(stage,config.asset))).digest('hex').slice(0,16);
 console.log(JSON.stringify({build:name,enabled,tiers:config.tiers.length}));
}
async function preflight(){
 fs.mkdirSync(stage,{recursive:true});
 const data=api(['shop','info','get']),shop=data.shop||data;
 if(String(shop.id)!==String(config.shopId))throw Error('Store identity mismatch');
 if(shop.currency!=='USD')throw Error('Only USD supported');
 const themes=api(['themes','list']);
 const live=(themes.themes||themes).find(t=>t.id===config.themeId);
 if(!live||String(live.published)!=='1')throw Error('Configured theme is not active');
 const bands=config.products.map(p=>p.band),active=config.tiers.filter(t=>t.active!==false);
 if(config.products.length!==2||new Set(bands).size!==2||!['low','high'].every(band=>bands.includes(band))||active.length!==600||new Set(config.tiers.map(t=>t.variantId)).size!==config.tiers.length||active.some(t=>!config.products.some(p=>p.id===t.productId)))throw Error('Incomplete product manifest');
 for(const product of config.products){
  const cents=product.band==='low'?lowTierCents():highTierCents();
  const actual=active.filter(t=>t.productId===product.id).map(t=>t.cents).sort((a,b)=>a-b);
  if(JSON.stringify(actual)!==JSON.stringify(cents))throw Error('Incomplete price tiers for '+product.band);
 }
 console.log(JSON.stringify({preflight:name,shopId:shop.id,themeId:live.id,currency:shop.currency}));
}
function readFile(type,location){return api(['themes','file','get','--params',JSON.stringify({theme_id:config.themeId,type,location})]).theme_file;}
function get(type,location){return readFile(type,location).content;}
function getLayout(){return get('layout','theme.liquid');}
function put(type,location,content,forceUpdate=false){
 const tree=forceUpdate?null:api(['themes','file','tree','--params',JSON.stringify({theme_id:config.themeId})]);
 const exists=forceUpdate||JSON.stringify(tree).includes('\"'+location+'\"');
 const payload=path.join(stage,'.theme-file-payload.json');
 fs.writeFileSync(payload,JSON.stringify({doc:{type,location,content}}));
 try{return {created:!exists,result:api(['themes','file',exists?'update':'create','--params',JSON.stringify({theme_id:config.themeId}),'--data','@'+payload])};}
 finally{fs.rmSync(payload,{force:true});}
}
if(action==='preflight')await preflight();
if(action==='build')await makeBuild();
async function ensureRelease(enabled){
 await makeBuild(enabled);
 const sources=['extensions/amao04-protection/src/index.js','extensions/amao04-protection/src/config.js','extensions/amao04-protection/src/protection.mjs','storefront/cart.mjs','storefront/service-details.mjs','storefront/learn-more.mjs','storefront/learn-more-styles.mjs','branding.mjs','catalog.mjs','package.json'];
 const signature=createHash('sha256').update(sources.map(f=>fs.readFileSync(path.join(stage,f),'utf8')).join('\n')).digest('hex');
 const receiptFile=path.join(stage,'release.json');
 const previous=fs.existsSync(receiptFile)?JSON.parse(fs.readFileSync(receiptFile)):null;
 const versions=config.extensionId?api(['checkout','versions','--extension-id',config.extensionId]).data.extensions:[];
 const release=planRelease(versions,previous?.extensionId===config.extensionId?previous:null,signature,config.version);
 config.version=release.version;
 if(release.push){
  const result=api(['checkout','push','--name','amao04-protection','--version',config.version]);
  const ext=JSON.parse(fs.readFileSync(path.join(stage,'extensions/amao04-protection/extension.json')));
  if(!ext.extensionId)throw Error('Push did not return extension ID');
  config.extensionId=ext.extensionId;
  fs.writeFileSync(receiptFile,JSON.stringify({signature,version:config.version,extensionId:config.extensionId,enabled}));
  // CLI constructs preview host from its current profile even with a store API override.
  if(result.preview_url){const url=new URL(result.preview_url);url.hostname=config.store;result.preview_url=url.toString();}
  console.log(JSON.stringify(result));
 }
 save();return release;
}
if(action==='push'){await preflight();await ensureRelease(true);}
if(action==='install'||action==='disable'){
 await preflight();
 if(action==='install'){
  const inspection=inspectConfiguredProtectionSkus(config,id=>api(['products','get','--params',JSON.stringify({product_id:id})]).product);
  if(!inspection.ok)throw Error('Protection SKUs do not match their price bands; run verify-skus.mjs '+name+' before installing');
 }
 const templateOriginals=configuredShippingTemplateAssets(config).map(asset=>{
  const original=get('assets',asset.location);
  patchCompiledShippingTemplate(original,config,asset.sha256);
  return {...asset,original};
 });
 const enabled=action==='install';
 await ensureRelease(enabled);
 const original=getLayout(),updated=patchLayout(original,config,enabled);
 const shippingOriginal=get('snippets','cart_free_shipping.liquid');
 const shippingUpdated=patchShippingSubtotal(shippingOriginal,config);
 let backup;
 if(option!=='--no-backup'){
  backup=path.join(app,'.backups',name,Date.now().toString());fs.mkdirSync(backup,{recursive:true});
  fs.writeFileSync(path.join(backup,'cart_free_shipping.liquid'),shippingOriginal);
  fs.writeFileSync(path.join(backup,'theme.liquid'),original);fs.writeFileSync(path.join(backup,'manifest.json'),JSON.stringify(config,null,2));
  for(const asset of templateOriginals)fs.writeFileSync(path.join(backup,asset.location),asset.original);
 }
 // Register the asset before exposing its Liquid URL in the published layout.
 if(getLayout()!==original)throw Error('Theme changed concurrently; retry after review');
 const assetContent=fs.readFileSync(path.join(stage,config.asset),'utf8');
 const uploaded=put('assets',config.asset,assetContent);
 ensureCartAssetRemoteUrl(uploaded.created,assetContent,()=>readFile('assets',config.asset),content=>put('assets',config.asset,content,true));
 if(shippingUpdated!==shippingOriginal){
  const fresh=get('snippets','cart_free_shipping.liquid');
  if(fresh!==shippingOriginal)throw Error('Free shipping snippet changed concurrently');
  put('snippets','cart_free_shipping.liquid',shippingUpdated);
 }
 for(const asset of templateOriginals){
  const fresh=get('assets',asset.location),updatedTemplate=patchCompiledShippingTemplate(fresh,config,asset.sha256);
  if(updatedTemplate!==fresh)put('assets',asset.location,updatedTemplate);
  if(get('assets',asset.location)!==updatedTemplate)throw Error('Compiled shipping template verification failed: '+asset.location);
 }
 if(get('snippets','cart_free_shipping.liquid')!==shippingUpdated)throw Error('Free shipping snippet verification failed');
 for(const asset of templateOriginals){
  const live=get('assets',asset.location);
  if(patchCompiledShippingTemplate(live,config,asset.sha256)!==live)throw Error('Compiled shipping template patch missing: '+asset.location);
 }
 if(getLayout()!==original)throw Error('Theme changed concurrently; retry after review');
 if(updated!==original)put('layout','theme.liquid',updated);
 if(getLayout()!==updated)throw Error('Theme verification failed');
 if(enabled){
  for(const p of config.products)api(['products','update','--params',JSON.stringify({product_id:p.id}),'--data',JSON.stringify({product:{published:true}})]);
  api(['checkout','deploy','--extension-id',config.extensionId,'--version',config.version]);
 }else{api(['checkout','deploy','--extension-id',config.extensionId,'--version',config.version]);}

 config.enabled=enabled;save();
 // Persist the actual remote state even if CDN propagation briefly fails verification.
 if(enabled)await verifyPublicCartAsset(config.store,config.asset,assetContent);
 console.log(JSON.stringify({installed:name,enabled,version:config.version,backup,layoutSha256:createHash('sha256').update(updated).digest('hex')}));
}
