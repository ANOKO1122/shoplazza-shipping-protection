import {branding} from '../branding.mjs';
const block=(name,body)=>`<!-- shipping-protection:${name}:start -->${body}<!-- shipping-protection:${name}:end -->`;
export function removeManaged(source){
 return source.replace(/<!-- shipping-protection:(head|script):start -->[\s\S]*?<!-- shipping-protection:\1:end -->/g,'')
 .replace(/<!-- shipping-protection:product:start -->[\s\S]*?<!-- shipping-protection:product:end -->/g,'{{ content_for_layout }}');
}
export function patchLayout(source,config,enabled=true){
 const managed=[...config.products,...(config.retiredProducts||[])];
 if(!/^[a-z0-9-]+\.js$/.test(config.asset)||!config.products.length||managed.some(p=>! /^[a-z0-9-]+$/.test(p.id)||! /^[a-z0-9-]+$/.test(p.handle)))throw Error('Invalid public product identity');
 source=removeManaged(source).replace(/<!-- amao04 shipping protection -->\s*<script[^>]*amao04-cart-protection\.js[^>]*><\/script>/g,'');
 if(!source.includes('</head>')||!source.includes('</body>')||(source.match(/{{\s*content_for_layout\s*}}/g)||[]).length!==1)throw Error('Unrecognized theme layout; refusing to replace');
 const condition=managed.map(p=>`product.id == '${p.id}'`).join(' or ');
 const css=managed.flatMap(p=>[
  `spz-product-snippet[product-id="${p.id}"]`,
  ...['.shoplazza-product-snippet','.product-snippet','.product-item','.product-card','.product-list-item','.search-result-item'].map(cls=>`${cls}:has(a[href*="/products/${p.handle}"])`)
 ]).join(',');
 const head=block('head',`{% if ${condition} %}<meta name="robots" content="noindex,nofollow">{% endif %}<style>${css}{display:none!important}</style>`);
 const product=block('product',`{% if ${condition} %}<main style="max-width:900px;margin:48px auto;padding:24px"><h1>Shipping Protection</h1><p>${branding.productDescription}</p><a href="{{ routes.root_url }}cart">Return to cart</a></main>{% else %}{{ content_for_layout }}{% endif %}`);
 const assetVersion=config.assetVersion||config.version;
 const assetQuery=assetVersion?`?v=${encodeURIComponent(assetVersion)}`:'';
 const script=block('script',`<script src="{{ '${config.asset}' | shoplaza_asset_url }}${assetQuery}" defer></script>`);
 return source.replace('</head>',head+'</head>').replace(/{{\s*content_for_layout\s*}}/,product).replace('</body>',(enabled?script:'')+'</body>');
}
