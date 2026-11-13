import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {scriptFingerprint} from '../scripts/script-fingerprint.mjs';
const execute=promisify(execFile);
const source=fileURLToPath(new URL('../',import.meta.url));
const manifest={store:'fixture.myshoplaza.com',hostnames:['fixture.myshoplaza.com'],enabled:true,storageNamespace:'fixture',productId:'product-a',tiers:[{variantId:'variant-a',productId:'product-a',cents:200},{variantId:'variant-b',productId:'product-a',cents:300}],conflictingProductIds:[],themeFamily:'hero',asset:'fixture-cart.js',extensionId:'fixture-extension',version:'1.0'};
async function buildFixture(t){
 const parent=await fs.mkdtemp(path.join(os.tmpdir(),'protection-build-test-')),runtime=path.join(parent,'runtime');
 t.after(()=>fs.rm(parent,{recursive:true,force:true}));
 await fs.mkdir(path.join(runtime,'stores'),{recursive:true});
 for(const entry of ['scripts','storefront','extensions','branding.mjs','catalog.mjs','package.json'])await fs.cp(path.join(source,entry),path.join(runtime,entry),{recursive:true});
 await fs.symlink(path.join(source,'node_modules'),path.join(runtime,'node_modules'),'dir');
 return {parent,runtime,async build(config=manifest){
  await fs.writeFile(path.join(runtime,'stores/fixture.json'),JSON.stringify(config));
  await execute(process.execPath,[path.join(runtime,'scripts/install.mjs'),'fixture','build'],{cwd:runtime,timeout:30000});
  return fs.readFile(path.join(runtime,'.build/fixture/fixture-cart.js'),'utf8');
 }};
}
test('bundle verification ignores build-root comments but detects executable changes',()=>{
 assert.equal(scriptFingerprint('// build/a.js\n(()=>{const price=2;window.fee=price})();'),scriptFingerprint('// /opt/build/a.js\n(()=>{const price=2;window.fee=price})();'));
 assert.notEqual(scriptFingerprint('window.fee=2'),scriptFingerprint('window.fee=3'));
 assert.notEqual(scriptFingerprint('window.url="https://one.test"'),scriptFingerprint('window.url="https://two.test"'));
 assert.notEqual(scriptFingerprint('"use strict";window.fee=2'),scriptFingerprint('window.fee=2'));
});
test('cart builds are independent of the containing application tsconfig',async t=>{
 const fixture=await buildFixture(t),baseline=await fixture.build();
 await fs.writeFile(path.join(fixture.parent,'tsconfig.json'),JSON.stringify({compilerOptions:{strict:true,alwaysStrict:true}}));
 assert.ok(await fixture.build()===baseline,'Parent tsconfig must not change the generated cart script');
});
test('JSONB tier key order is stable while real configuration and code changes retain distinct fingerprints',async t=>{
 const fixture=await buildFixture(t),baseline=await fixture.build(),fingerprint=scriptFingerprint(baseline);
 const reordered={...manifest,tiers:manifest.tiers.map(({variantId,productId,cents})=>({cents,productId,variantId}))};
 assert.ok(await fixture.build(reordered)===baseline,'JSONB object key order must not change the generated cart script');
 for(const [key,value] of [['cents',201],['productId','product-other'],['variantId','variant-other']]){
  const changed={...manifest,tiers:[{...manifest.tiers[0],[key]:value},manifest.tiers[1]]};
  assert.notEqual(scriptFingerprint(await fixture.build(changed)),fingerprint,key+' must remain verified');
 }
 assert.notEqual(scriptFingerprint(await fixture.build({...manifest,tiers:[...manifest.tiers].reverse()})),fingerprint);
 await fs.appendFile(path.join(fixture.runtime,'storefront/index.js'),'\nwindow.fixtureExecutableChange=true;\n');
 assert.notEqual(scriptFingerprint(await fixture.build()),fingerprint);
});
