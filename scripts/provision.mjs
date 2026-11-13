import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {platform,app} from './platform.mjs';
import {lowTierCents,highTierCents} from '../catalog.mjs';
import {branding} from '../branding.mjs';
const name=process.argv[2];if(!/^[a-z0-9-]+$/.test(name||''))throw Error('Usage: provision.mjs store');
const file=path.join(app,'stores',name+'.json'),config=JSON.parse(fs.readFileSync(file));
const save=()=>fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');
// A stable handle plus platform idempotency token recovers a create if interrupted before save.
for(const band of ['low','high']){
 const cents=band==='low'?lowTierCents():highTierCents();
 const handle='shipping-protection-'+band,spu='SHIPPING-PROTECTION'+(band==='low'?'':'-'+band.toUpperCase());
 let saved=config.products.find(p=>p.band===band),product;
 if(saved)product=platform(config.store,['products','get','--params',JSON.stringify({product_id:saved.id})]).product;
 else{
  const matches=platform(config.store,['products','list','--params',JSON.stringify({title:'Shipping Protection',limit:100})]).products||[];
  product=matches.find(p=>p.handle===handle);
  if(product&&product.spu!==spu)throw Error('Existing handle has a different SPU; refusing to adopt');
  if(!product){
   const values=cents.map(c=>(c/100).toFixed(2));
   const payload={product:{title:'Shipping Protection',handle,spu,published:false,requires_shipping:false,taxable:false,inventory_tracking:false,has_only_default_variant:false,need_variant_image:false,description:branding.productDescription,images:[{src:'https://img.staticdj.com/d2c6c9543ba82ec28012e69511862c75.png',alt:'Shipping protection parcel and shield'}],options:[{name:'Protection fee',values}],variants:values.map((price,i)=>({position:i+1,option1:price,price:Number(price),sku:spu+'-'+cents[i]})),unique_token:crypto.createHash('sha256').update(config.store+':shipping-protection:'+band+':v1').digest('hex').slice(0,32)}};
   product=platform(config.store,['products','create','--data',JSON.stringify(payload)]).product;
  }
  saved={id:product.id,handle:product.handle,spu,band};config.products.push(saved);save();
 }
 const actual=product.variants.map(v=>Math.round(Number(v.price)*100)).sort((a,b)=>a-b);
 if(JSON.stringify(actual)!==JSON.stringify(cents))throw Error('Unexpected price tiers on '+product.id);
 const liveIds=new Set(product.variants.map(v=>v.id));
 config.tiers=config.tiers.filter(t=>!liveIds.has(t.variantId)&&(t.active===false||(t.productId!==product.id&&!(band==='low'&&!t.productId))));
 config.tiers.push(...product.variants.map(v=>({variantId:v.id,productId:product.id,cents:Math.round(Number(v.price)*100)})));
 config.tiers.sort((a,b)=>a.cents-b.cents);if(band==='low')config.productId=product.id;save();
 console.log(JSON.stringify({store:config.store,band,productId:product.id,variants:product.variants.length,published:!!product.published}));
}
