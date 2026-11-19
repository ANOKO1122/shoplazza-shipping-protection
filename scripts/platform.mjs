import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
export const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function storeToken(domain){
 if(!/^[a-z0-9-]+\.myshoplaza\.com$/.test(domain))throw Error('Invalid store domain');
 return process.env.SHOPLAZZA_ACCESS_TOKEN||execFileSync('docker',['exec','-i','-e','PROTECTION_STORE='+domain,process.env.PROTECTION_CONTAINER||'support-system-support-bridge-1','node','-'],{input:fs.readFileSync(path.join(app,'scripts/store-token.cjs')),encoding:'utf8'}).trim();
}
export function platform(domain,args,cwd=app){
 if(!/^[a-z0-9-]+\.myshoplaza\.com$/.test(domain))throw Error('Invalid store domain');
 const deadline=Number(process.env.PROTECTION_DEADLINE_AT||0),remaining=deadline?deadline-Date.now():120000;
 if(!Number.isFinite(remaining)||remaining<=0)throw Error('Protection installation deadline exceeded; inspect before retrying');
 const token=storeToken(domain);
 const env={...process.env,SHOPLAZZA_ACCESS_TOKEN:token,SHOPLAZZA_CLI_API_BASE_URL:'https://'+domain};
 if(args[0]==='checkout'){
  // Checkout push also reads the store from a CLI profile when building its preview URL.
  const configHome=path.join(app,'.build','cli-config',domain);
  const dir=path.join(configHome,'shoplazza-cli');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const profile='shipping-protection';
  const config={configVersion:2,currentProfile:profile,profiles:[{name:profile,storeDomain:domain}]};
  const file=path.join(dir,'config.json');
  const temp=file+'.'+process.pid;
  fs.writeFileSync(temp,JSON.stringify(config),{mode:0o600});
  fs.renameSync(temp,file);
  env.XDG_CONFIG_HOME=configHome;
  env.SHOPLAZZA_CLI_PROFILE=profile;
 }
 const r=spawnSync(process.env.SHOPLAZZA_CLI_BIN||path.join(app,'node_modules/shoplazza-cli/bin/shoplazza'),['--no-input',...args],{cwd,env,encoding:'utf8',maxBuffer:32*1024*1024,timeout:Math.min(120000,remaining),killSignal:'SIGKILL'});
 if(r.error)throw Error('Platform command timed out or could not start; inspect before retrying');
 const output=(r.stdout||'').split(token).join('[redacted]');
 if(r.status!==0)throw Error(output+String(r.stderr||'').split(token).join('[redacted]'));
 const result=JSON.parse(output);if(result.ok===false)throw Error(JSON.stringify(result));return result.data??result;
}
