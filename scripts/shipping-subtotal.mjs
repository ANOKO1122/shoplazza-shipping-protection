import {createHash} from 'node:crypto';

export function shippingSubtotal(cart,ids){
 const fee=(cart.line_items||[]).filter(line=>ids.includes(line.product_id)).reduce((sum,line)=>sum+Math.round(Number(line.final_line_price??line.line_price)*100),0);
 return Math.max(0,Math.round(Number(cart.total_price||0)*100)-fee)/100;
}
export function patchShippingSubtotal(source,config){
 const original=config.themeFamily==='nova'?'var total_price = data.total_price;':'const totalPrice = (data && data.total_price) || (data && data.cart && data.cart.total_price) || 0;';
 source=source.replace(/\/\* shipping-protection:shipping-base:start \*\/[\s\S]*?\/\* shipping-protection:shipping-base:end \*\//g,original);
 if(source.split(original).length!==2)throw Error('Unrecognized free shipping snippet; refusing to replace');
 const variable=config.themeFamily==='nova'?'total_price':'totalPrice';
 const value=`(${shippingSubtotal.toString()})(data.cart || data,${JSON.stringify(config.products.map(p=>p.id))})`;
 return source.replace(original,`/* shipping-protection:shipping-base:start */ const ${variable} = ${value}; /* shipping-protection:shipping-base:end */`);
}
export function patchCompiledShippingTemplate(source,config,expectedSha256){
 if(config.themeFamily!=='nova'||!/^[a-f0-9]{64}$/.test(expectedSha256||''))throw Error('Invalid compiled shipping template configuration');
 const original='var total_price = data.total_price;';
 const normalized=source.replace(/\/\* shipping-protection:shipping-base:start \*\/[\s\S]*?\/\* shipping-protection:shipping-base:end \*\//g,original);
 if(normalized.split(original).length!==3)throw Error('Compiled shipping template must contain exactly two calculations');
 if(createHash('sha256').update(normalized).digest('hex')!==expectedSha256)throw Error('Compiled shipping template source changed; review before installing');
 const value=`(${shippingSubtotal.toString()})(data.cart || data,${JSON.stringify(config.products.map(p=>p.id))})`;
 return normalized.replaceAll(original,`/* shipping-protection:shipping-base:start */ const total_price = ${value}; /* shipping-protection:shipping-base:end */`);
}
export function configuredShippingTemplateAssets(config){
 const assets=config.freeShippingTemplateAssets;
 if(assets===undefined)return [];
 if(config.themeFamily!=='nova'||!Array.isArray(assets)||assets.length!==2
  ||assets.some(a=>!/^[a-z0-9_-]+\.tpl$/.test(a?.location||'')||!/^[a-f0-9]{64}$/.test(a?.sha256||''))
  ||new Set(assets.map(a=>a.location)).size!==2)throw Error('Invalid compiled shipping template assets');
 return assets;
}
