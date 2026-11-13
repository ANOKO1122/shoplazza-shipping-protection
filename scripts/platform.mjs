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
 const r=spawnSync(process.env.SHOPLAZZA_CLI_BIN||path.join(app,'node_modules/shoplazza-cli/bin/shoplazza'),['--no-input',...args],{cwd,env:{...process.env,SHOPLAZZA_ACCESS_TOKEN:token,SHOPLAZZA_CLI_API_BASE_URL:'https://'+domain},encoding:'utf8',maxBuffer:32*1024*1024,timeout:Math.min(120000,remaining),killSignal:'SIGKILL'});
 if(r.error)throw Error('Platform command timed out or could not start; inspect before retrying');
 const output=(r.stdout||'').split(token).join('[redacted]');
 if(r.status!==0)throw Error(output+String(r.stderr||'').split(token).join('[redacted]'));
 const result=JSON.parse(output);if(result.ok===false)throw Error(JSON.stringify(result));return result.data??result;
}
