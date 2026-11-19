import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const server=createServer(async(req,res)=>{
  if(req.url==='/') {res.setHeader('Content-Type','text/html');res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;min-height:1600px"><main><h1>Cart</h1><section id="widget" style="margin:24px;padding:16px;border:1px solid #ddd"><label><input type="checkbox"> Shipping Protection</label><span data-price>for $1.98 USD</span><span id="trigger"></span><p role="status"></p></section><button id="outside">Checkout</button></main><script type="module">import {infoButtonMarkup,mountServiceDetails} from '/storefront/service-details.mjs';const root=document.querySelector('#widget');document.querySelector('#trigger').innerHTML=infoButtonMarkup;window.changes=0;root.querySelector('input').addEventListener('change',()=>window.changes++);window.cleanup=mountServiceDetails(root,'shipment');window.ready=true;</script>`);return;}
  try{res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL('../..'+req.url,import.meta.url)));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
for(const width of [1440,390,320]){
  const page=await browser.newPage({viewport:{width,height:width===320?568:900}});
  await page.route('https://us-seel.com/assets/protection-parcel-hero.webp',route=>route.fulfill(process.env.PROTECTION_HERO_PATH?{path:process.env.PROTECTION_HERO_PATH,contentType:'image/webp'}:{body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWZkAAAAASUVORK5CYII=','base64'),contentType:'image/png'}));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.ready);
  const trigger=page.getByRole('button',{name:'Learn more about Shipping Protection'});
  await trigger.click({timeout:2500});
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  assert.match(await dialog.locator('.hero').innerText(),/\$1.98/);
  assert.match(await dialog.locator('h2').innerText(),/What.s protected/);
  assert.equal(await dialog.getByRole('link',{name:'Details & FAQs'}).getAttribute('href'),'https://us-seel.com/protection/help');
  assert.equal(await dialog.getByRole('link',{name:'Privacy Policy'}).getAttribute('href'),'https://us-seel.com/protection/privacy');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const box=await dialog.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width&&box.y>=0&&box.y+box.height<=page.viewportSize().height+1);
  await dialog.locator('img').evaluate(img=>img.decode());
  assert.ok((await dialog.locator('img').boundingBox()).height < 250, 'hero must stay a compact banner');
  assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth),false,'no horizontal overflow in dialog');
  assert.equal(await dialog.getByText(/the Shipping Protection fee is non-refundable/).isVisible(),true);
  await dialog.locator('summary').click();
  assert.equal(await dialog.getByText(/return shipping fees/).isVisible(),true);
  assert.equal(await dialog.getByText(/shipping address you provided was incorrect/).isVisible(),true);
  await dialog.locator('summary').click();
  await page.screenshot({path:`/tmp/protection-learn-more-${width}.png`});
  await dialog.getByRole('button',{name:'Continue without protection',exact:true}).click();
  assert.equal(await page.locator('#widget input').isChecked(),false);assert.equal(await page.evaluate(()=>window.changes),0);
  await trigger.click();await dialog.getByRole('button',{name:'Protect my order',exact:true}).click();
  assert.equal(await page.locator('#widget input').isChecked(),true);assert.equal(await page.evaluate(()=>window.changes),1);
  await trigger.click();await dialog.getByRole('button',{name:'Continue with protection',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.changes),1);
  await trigger.click();await dialog.getByRole('button',{name:'Keep current selection',exact:true}).click();
  assert.equal(await page.locator('#widget input').isChecked(),true);
  await trigger.click();await page.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
  await page.evaluate(()=>{document.querySelector('#widget input').disabled=true;document.querySelector('[data-price]').textContent='for $12.60 USD';});
  await trigger.click();assert.match(await dialog.locator('.hero').innerText(),/\$12.60/);assert.equal(await dialog.getByRole('button',{name:/protection|Protect my order/}).first().isDisabled(),true);
  await page.evaluate(()=>{document.querySelector('#widget input').disabled=false;});
  await page.waitForFunction(()=>!document.querySelector('dialog > div').shadowRoot.querySelector('[data-sp-enable]').disabled);
  await dialog.getByRole('button',{name:'Close service details'}).click();
  await trigger.click();await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(()=>document.querySelector('dialog').contains(document.activeElement)),true,'focus stays in dialog');
  await page.mouse.click(2,2);assert.equal(await dialog.isVisible(),false,'backdrop closes');
  assert.equal(await page.locator('#widget input').isChecked(),true,'backdrop preserves protection');
  await trigger.click();
  await page.evaluate(()=>window.cleanup());assert.equal(await page.locator('dialog').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.style.overflow),'');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}: actions, state, focus, price, links, bounds, cleanup`);await page.close();
}
}finally{await browser.close();server.close();}
