import {createHash} from 'node:crypto';
import {transformSync} from 'esbuild';
export function scriptFingerprint(source){
 const canonical=transformSync(source,{loader:'js',minify:true,target:'es2020',legalComments:'none'}).code;
 return createHash('sha256').update(canonical).digest('hex');
}
