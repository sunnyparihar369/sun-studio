// Exercise the same private Python/Node bridge as the Studio. The source
// episode and its MP4 are left untouched. No external services are used.
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {parseArgs} from 'node:util';
import {closeSessions,renderSession} from '../studio/render-session.mjs';
const {positionals:[input],values}=parseArgs({allowPositionals:true,options:{
 repeat:{type:'string',default:'5'},format:{type:'string'},backend:{type:'string',default:'auto'},
 quality:{type:'string'},workers:{type:'string'}}});
if(!input)throw Error('Supply an existing episode JSON file');
const e=JSON.parse(readFileSync(input,'utf8'));
const count=Number(values.repeat),formats=values.format==='both'?['16x9','9x16']:[values.format||e.format||'16x9'];
if(!Number.isInteger(count)||count<1||count>25)throw Error('Use 1–25 iterations');
if(values.quality)e.quality=Number(values.quality);
if(![480,720,1080,2160].includes(e.quality||1080))throw Error('Unsupported quality');
e.id='benchmark-'+randomUUID();
const dir=join('out',e.id),file=join(dir,'input.json');
mkdirSync(dir,{recursive:true});writeFileSync(file,JSON.stringify(e));
const results=[],children=new Set();
async function measure(format,mode){
 if(mode==='cold')closeSessions();
 const start=performance.now(),bridge=renderSession(children,line=>console.log(line));
 const args=['-u','scripts/render_episode.py',file,'--format',format,'--backend',values.backend,mode==='reuse'?'--reuse':'--force'];
 if(values.workers)args.push('--concurrency',values.workers);
 const child=spawn('python',args,{windowsHide:true,env:{...process.env,PYTHONUTF8:'1',SUN_RENDER_CHANNEL:bridge.channel}});
 let stderr='';
 child.stderr.on('data',s=>stderr=(stderr+s).slice(-1800));
 child.stdin.on('error',()=>{});
 createInterface({input:child.stdout}).on('line',s=>bridge.handle(s,child));
 await new Promise((resolve,reject)=>{
  child.on('error',reject);
  child.on('close',c=>c?reject(Error(stderr)):resolve());
 });
 const ms=Math.round(performance.now()-start);
 const profile=JSON.parse(readFileSync(join(dir,format,'profile.json'),'utf8'));
 results.push({format,mode,ms,profile});
 writeFileSync(join(dir,'benchmark.json'),JSON.stringify(results,null,2));
 console.log(format,mode,ms+'ms',profile.worker?.warm?'warm worker':'');
}
try{
 for(const fmt of formats)for(let i=0;i<count;i++){
  for(const mode of ['cold','warm','reuse'])await measure(fmt,mode);
 }
 for(const fmt of formats)for(const mode of ['cold','warm','reuse']){
  const times=results.filter(r=>r.format===fmt&&r.mode===mode).map(r=>r.ms).sort((a,b)=>a-b);
  console.log(fmt,mode,'median',(times[Math.floor(count/2)]+times[Math.floor((count-1)/2)])/2,'ms');
 }
 console.log('Benchmark report',join(dir,'benchmark.json'));
}finally{closeSessions()}
