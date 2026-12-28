import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import lock from './styles.lock.json' with {type:'json'};

const upstream='https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/'+lock.revision+'/';
const assets=slug=>['style.json','STYLE.md','poster.jpg'].map(file=>'styles/'+slug+'/'+file);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const cache=path.resolve('out/style-library',lock.revision);
const home=path.join(os.homedir(),'lemo-opuscar');

function verified(root,file,hashes){
  try{return digest(fs.readFileSync(path.join(root,file)))===hashes[file]}
  catch{return false}
}

// An explicit path owns the whole catalogue. Otherwise prefer the user's own
// styles and fill missing entries from Sunny's independently verified cache.
export function styleLibrary(options={}){
  const {override=process.env.LEMO_OPUSCAR_HOME,local=home,managed=cache,hashes=lock.files}=options;
  const paths=Object.keys(hashes);
  const names=paths.filter(p=>/^styles\/[a-z0-9-]+\/style\.json$/.test(p)).map(p=>p.split('/')[1]);
  const notices=paths.filter(p=>/^(LICENSE|LICENSES\/[\w.-]+\.txt|REUSE\.toml)$/.test(p));
  const bySlug=new Map(),folders=new Map(),missing=[];
  function add(root,slug){
    const dir=path.join(root,'styles',slug);
    try{
      const {en,category_en,uses,num}=JSON.parse(fs.readFileSync(path.join(dir,'style.json'),'utf8'));
      if(typeof en!=='string'||!en||!fs.statSync(path.join(dir,'STYLE.md')).size||!fs.statSync(path.join(dir,'poster.jpg')).size)return;
      bySlug.set(slug,{slug,name:en,group:category_en,uses:Array.isArray(uses)?uses:[],num});
      folders.set(slug,dir);
    }catch{ /* Ignore incomplete local styles. */ }
  }
  const user=override||local;
  const root=path.join(user,'styles');
  if(fs.statSync(root,{throwIfNoEntry:false})?.isDirectory())for(const slug of fs.readdirSync(root)){
    if(slug!=='original'&&/^[a-z0-9-]+$/.test(slug))add(user,slug);
  }
  if(!override&&names.some(slug=>!bySlug.has(slug))){
    const pending=notices.filter(file=>!verified(managed,file,hashes));
    missing.push(...pending);
    for(const slug of names){
      if(bySlug.has(slug))continue;
      const files=assets(slug).filter(file=>!verified(managed,file,hashes));
      if(!pending.length&&!files.length)add(managed,slug);
      missing.push(...files);
    }
  }
  return {
    catalogue:[...bySlug.values()].sort((a,b)=>Number(a.num)-Number(b.num)),
    guide:slug=>fs.readFileSync(path.join(folders.get(slug),'STYLE.md'),'utf8'),
    poster:slug=>path.join(folders.get(slug),'poster.jpg'),
    missing,managed
  };
}

async function download(file,root,expected,request,signal){
  const response=await request(upstream+file,{
    redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(18000)])
  });
  if(!response.ok){
    await response.body?.cancel();
    throw Error('HTTP '+response.status+' for '+file);
  }
  const bytes=Buffer.from(await response.arrayBuffer());
  if(digest(bytes)!==expected)throw Error('Checksum mismatch for '+file);
  const dest=path.join(root,file),temp=dest+'.'+randomUUID()+'.tmp';
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  try{
    fs.writeFileSync(temp,bytes,{flag:'wx'});
    fs.renameSync(temp,dest);
  }finally{fs.rmSync(temp,{force:true})}
}

// Install only data files and notices from the pinned upstream revision.
// Interrupted installs resume file by file, even on machines without Git.
export async function installStyles(options={}){
  const {request=fetch,log=console.log,hashes=lock.files}=options;
  const current=styleLibrary(options);
  const {missing,managed}=current;
  if(!missing.length)return current;
  log('Installing Lemo-Opuscar by Lemomo (LemoLab) from GitHub. Up to 36 MB.');
  log('Guides CC BY-NC 4.0, posters CC BY 4.0. See THIRD_PARTY.md for credits and terms.');
  const controller=new AbortController();
  let next=0,done=0;
  async function worker(){
    while(next<missing.length&&!controller.signal.aborted){
      const file=missing[next++];
      for(let attempt=0;attempt<3;attempt++){
        try{
          await download(file,managed,hashes[file],request,controller.signal);
          break;
        }catch(error){
          if(controller.signal.aborted)return;
          if(attempt===2){
            controller.abort(error);
            return;
          }
          await delay(500*(attempt+1));
        }
      }
      if(++done%30===0||done===missing.length)log('Style files verified: '+done+'/'+missing.length);
    }
  }
  await Promise.all(Array.from({length:6},worker));
  const result=styleLibrary(options);
  if(result.missing.length){
    log('Style download incomplete. '+(controller.signal.reason?.message||'Files missing.')+
      ' Sunny Original is available. Reopen Sunny Studio or run npm run setup to resume.');
  }
  return result;
}

export async function prepareStyles(){
  try{
    const {catalogue}=await installStyles();
    console.log('Style library ready: '+(catalogue.length+1)+' styles including Sunny Original.');
  }catch(error){
    console.warn('Could not prepare the style library. Retry npm run setup.',error.message);
  }
}
