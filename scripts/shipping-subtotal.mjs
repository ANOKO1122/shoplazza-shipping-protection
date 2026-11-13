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
