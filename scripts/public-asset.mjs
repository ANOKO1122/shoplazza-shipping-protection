import {scriptFingerprint} from './script-fingerprint.mjs';

export function ensureCartAssetRemoteUrl(created,expectedSource,read,update){
 let file=read();
 if(file?.content!==expectedSource)throw Error('Cart asset changed concurrently; inspect before retrying');
 if(created&&!file.remote_url){
  update(expectedSource);
  file=read();
  if(file?.content!==expectedSource)throw Error('Cart asset changed concurrently; inspect before retrying');
 }
 if(typeof file.remote_url!=='string'||!file.remote_url.trim())throw Error('Cart asset remote_url is missing; inspect before publishing');
 return file.remote_url;
}

export async function verifyPublicCartAsset(store,asset,expectedSource,fetcher=fetch,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 if(!/^[a-z0-9-]+\.myshoplaza\.com$/.test(store)||!/^[a-z0-9-]+\.js$/.test(asset))throw Error('Invalid public cart asset identity');
 const pageUrl=`https://${store}/cart?preview_theme_id=1`;
 for(let attempt=0;attempt<4;attempt++){
  try{
   const options={headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)};
   const page=await fetcher(pageUrl,options);
   if(!page.ok)throw Error(`Public cart page returned HTTP ${page.status}`);
   const html=await page.text();
   const managed=html.match(/<!-- shipping-protection:script:start -->([\s\S]*?)<!-- shipping-protection:script:end -->/);
   const src=managed?.[1].match(/<script\b[^>]*\bsrc=(['"])(.*?)\1/i)?.[2];
   if(!src)throw Error('Public cart script tag is missing');
   const url=new URL(src,pageUrl);
   const cdnHosts=new Set(['static.staticdj.com','static.shoplazza.com','cdn.shoplazza.com']);
   if(url.protocol!=='https:'||!cdnHosts.has(url.hostname)||!url.pathname.split('/').pop()?.startsWith(asset.slice(0,-3)))throw Error('Public cart script URL is unexpected');
   const script=await fetcher(url.toString(),options);
   if(!script.ok)throw Error(`Public cart script returned HTTP ${script.status}`);
   const actual=await script.text();
   if(scriptFingerprint(actual)!==scriptFingerprint(expectedSource))throw Error('Public cart script differs from the installed asset');
   return url.toString();
  }catch(error){
   if(attempt===3)throw error;
   await sleep(250*2**attempt);
  }
 }
}
