function parts(v){if(!/^\d+(\.\d+){1,2}$/.test(v))throw Error('Unsupported release version: '+v);return v.split('.').map(Number);}
function compare(a,b){const aa=parts(a),bb=parts(b);for(let i=0;i<3;i++){const d=(aa[i]||0)-(bb[i]||0);if(d)return d;}return 0;}
export function planRelease(versions,previous,signature,requested){
 if(previous?.signature===signature&&versions.some(v=>v.version===previous.version)&&compare(previous.version,requested)>=0)return {version:previous.version,push:false};
 const highest=versions.map(v=>v.version).sort(compare).at(-1);
 if(!highest||compare(requested,highest)>0)return {version:requested,push:true};
 const [major,minor]=parts(highest);return {version:`${major}.${minor+1}`,push:true};
}
