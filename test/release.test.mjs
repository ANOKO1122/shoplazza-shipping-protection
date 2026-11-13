import test from 'node:test';import assert from 'node:assert/strict';
import {planRelease} from '../scripts/release.mjs';
test('same verified source reuses existing release',()=>{
 assert.deepEqual(planRelease([{version:'1.6'}],{signature:'enabled-a',version:'1.6'},'enabled-a','1.6'),{version:'1.6',push:false});
});
test('disabled source then reenabled source each gets a fresh checkout release',()=>{
 const off=planRelease([{version:'1.6'}],{signature:'enabled-a',version:'1.6'},'disabled-a','1.6');assert.deepEqual(off,{version:'1.7',push:true});
 const on=planRelease([{version:'1.7'}],{signature:'disabled-a',version:'1.7'},'enabled-a','1.7');assert.deepEqual(on,{version:'1.8',push:true});
});
test('missing server version or changed source cannot reuse stale release',()=>{
 assert.equal(planRelease([],{signature:'x',version:'1.0'},'x','1.0').push,true);
 assert.equal(planRelease([{version:'1.9'}],{signature:'x',version:'1.9'},'new','1.9').version,'1.10');
});
