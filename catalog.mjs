export function lowTierCents(){
 return [198,...Array.from({length:299},(_,i)=>201+i)];
}
export function highTierCents(){
 return [...Array.from({length:201},(_,i)=>500+i),...Array.from({length:99},(_,i)=>708+i*10)];
}
export function storeAllowed(config,hostname){
 return config.enabled===true&&(config.hostnames||[config.store]).includes(hostname);
}
export function protectionProductIds(config){return [...new Set([config.productId,...config.tiers.map(t=>t.productId)].filter(Boolean))];}
