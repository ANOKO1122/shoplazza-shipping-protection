import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { platform, app } from './platform.mjs';
const [name,action] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(name||'') || !['check','install','disable'].includes(action)) throw Error('Invalid admin command');
const domain=name+'.myshoplaza.com', file=path.join(app,'stores',name+'.json');
const config=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
const result=(health,message,active_theme_id)=>console.log(JSON.stringify({protection_result:true,health,message,active_theme_id}));
const themesResponse=platform(domain,['themes','list']);
const live=(themesResponse.themes||themesResponse).find(t=>String(t.published)==='1');
if(!live) throw Error('无法确认当前已发布主题');
if(!config||String(live.id)!==String(config.themeId)) {
  if(action!=='check') throw Error('主题尚未适配或主题已更换，请先重新适配');
  result('needs_adaptation',config?'店铺已更换主题，需要重新适配后发布':'尚未建立经过验证的主题安装配置',String(live.id));
} else {
  function run(script,args) {
    const run=spawnSync(process.execPath,[path.join(app,'scripts',script),...args],{cwd:app,env:process.env,encoding:'utf8',maxBuffer:4*1024*1024});
    if(run.status!==0) throw Error(run.stderr||run.stdout||'安装检查失败');
    process.stdout.write(run.stdout||'');
  }
  run('install.mjs',[name,'preflight']);
  if(action==='check') run('install.mjs',[name,'build']);
  else run('install.mjs',[name,action]);
  run('verify-install.mjs',[name]);
  const current=JSON.parse(fs.readFileSync(file,'utf8'));
  result(current.enabled?'healthy':'disabled',current.enabled?'购物车、结账扩展和保障商品检测一致':'组件已暂停；历史订单和保障商品保留',String(live.id));
}
