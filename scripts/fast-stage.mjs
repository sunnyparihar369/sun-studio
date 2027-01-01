import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {availableParallelism,totalmem} from 'node:os';
import {browser as executablePath} from '../studio/browser.mjs';
import {graphicsArgs,probeWebGL} from '../studio/graphics.mjs';
import {capacity,preferred,summarize} from './render-policy.mjs';
import {encodeFrames} from './encode-frames.mjs';

const cpu=['-c:v','libx264','-crf','16','-pix_fmt','yuvj420p','-colorspace','bt470bg','-color_range','pc','-video_track_timescale','90000'];
const round=v=>Math.round(v*100)/100;
const tuningKey=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const read=(folder,name)=>readFileSync(resolve(folder,name));

export function directRenderer(){
 let browser,bundle,device,project,pages=[];
 const tuned=new Set();
 async function dispose(){
  pages=[];device=undefined;project=undefined;
  const b=browser;browser=null;
  await b?.close().catch(()=>{});
 }
 async function pageAt(i,spatial,stats){
  if(!browser?.isConnected()){
   const start=performance.now();
   const [{chromium},{build}]=await Promise.all([import('playwright-core'),import('esbuild')]);
   if(!bundle){
    const before=performance.now();
    bundle=(await build({entryPoints:['src/direct-browser.mjs'],bundle:true,format:'iife',globalName:'Direct',write:false,minify:true})).outputFiles[0].text;
    stats.bundleMs=round(performance.now()-before);
   }
   pages=[];
   browser=await chromium.launch({headless:true,executablePath:executablePath(),args:graphicsArgs(true)});
   stats.browserMs=round(performance.now()-start-(stats.bundleMs||0));
  }
  if(!pages[i]||pages[i].isClosed()){
   const page=await browser.newPage();
   await page.route('**/*',r=>r.abort());
   device=await page.evaluate(probeWebGL);
   await page.addScriptTag({content:bundle});
   pages[i]=page;
  }
  if(!device&&spatial)throw Error('GPU unavailable for direct playback');
  stats.device=device||'Canvas 2D';
  return pages[i];
 }
 async function render({job,shot,manifest,width,height,fps,projectId,stats}){
  const start=performance.now(),m=shot.motionCode,folder=manifest.publicDir;
  const native=manifest.backend==='native'&&!m.spatial;
  const track=read(folder,'motion/'+m.hash+'.json.gz');
  const n=job.range[1]-job.range[0]+1;
  let workers=1,sources=[];
  if(project!==projectId){
   await Promise.all(pages.map(p=>p.close().catch(()=>{})));pages=[];project=projectId;
  }
  stats.backend=native?'native-skia':m.spatial?'direct-webgl':'direct-canvas';
  if(native){
   const [{createCanvas},{prepare,canvasPlayer,held}]=await Promise.all([import('@napi-rs/canvas'),import('../src/direct-frames.mjs')]);
   const data=prepare(JSON.parse(gunzipSync(track,{maxOutputLength:64000000})),shot);
   const flat=canvasPlayer(createCanvas,width,height);
   let previous;
   sources=[async i=>{
    if(previous&&held(data,i,m.renderMode))return {bytes:previous,held:true,draw:0,capture:0};
    const t=performance.now(),canvas=flat.paint(data,shot,i,fps),painted=performance.now();
    previous=canvas.data();
    return {bytes:previous,draw:painted-t,capture:performance.now()-painted};
   }];
  }else{
   const assets={};
   for(const id of m.models||[]){
    if(!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid GLB fingerprint');
    assets[id]=read(folder,'models/'+id+'.glb').toString('base64');
   }
   const input={width,height,fps,shot,track:track.toString('base64'),assets};
   const limit=capacity(width,height,!!m.spatial);
   async function add(count){
    while(sources.length<count){
     const page=await pageAt(sources.length,m.spatial,stats);
     const ms=await page.evaluate(data=>window.Direct.load(data),input);
     stats.prepareTrackMs=round((stats.prepareTrackMs||0)+ms);
     sources.push(i=>page.evaluate(index=>window.Direct.frame(index),i));
    }
   }
   await add(1);
   const key=tuningKey([job.revision,device,browser.version(),totalmem(),availableParallelism(),width,height,m.renderMode,!!m.spatial]);
   const file=resolve('out/render-tuning',key+'.json');
   if(manifest.tune&&!tuned.has(key)&&!manifest.concurrency){
    const trials=[];
    for(const count of [1,2,4]){
     if(count>limit)break;
     await add(count);
     const batch=k=>Promise.all(sources.slice(0,count).map((fn,j)=>fn(Math.floor((k+j)*n/8))));
     await batch(0);
     const t=performance.now();
     for(let k=0;k<8;k+=count)await batch(k);
     trials.push({workers:count,ms:round(performance.now()-t)});
    }
    stats.trials=trials;
    mkdirSync(resolve('out/render-tuning'),{recursive:true});
    const temp=file+'.'+process.pid+'.tmp';
    writeFileSync(temp,JSON.stringify({workers:preferred(trials),trials}));
    renameSync(temp,file);tuned.add(key);
   }
   if(manifest.concurrency)workers=Math.min(4,manifest.concurrency);
   else{
    try{
     const choice=JSON.parse(readFileSync(file,'utf8')).workers;
     if([1,2,4].includes(choice))workers=Math.min(choice,limit);
     // Additional cold tabs can cost more than they save on a short shot.
     if(n<120&&!stats.trials)workers=Math.min(workers,Math.max(1,pages.length));
    }catch{}
   }
   await add(workers);
   for(const p of pages.splice(workers))await p.close();
  }
  stats.workers=workers;
  stats.startupMs=round(performance.now()-start);
  const timings=[],draw=[],capture=[];
  console.log('[render] '+stats.backend+' · '+workers+' worker(s)');
  try{
   await encodeFrames(async({onFrameBuffer})=>{
    const batch=i=>Promise.all(sources.slice(0,Math.min(workers,n-i)).map(async(fn,k)=>{
     const t=performance.now(),result=await fn(i+k);
     timings.push(performance.now()-t);
     return result;
    }));
    let next=batch(0);
    for(let i=0;i<n;i+=workers){
     const results=await next;
     // Bound readback to one pending batch. Native RGBA buffers alias
     // the canvas memory and must finish writing before the next draw.
     if(!native&&i+workers<n){next=batch(i+workers);next.catch(()=>{})}
     for(const [j,r] of results.entries()){
      if(i+j===0)stats.firstFrameMs=round(performance.now()-start);
      draw.push(r.draw);capture.push(r.capture);
      if(r.held)stats.reusedFrames=(stats.reusedFrames||0)+1;
      await onFrameBuffer(r.bytes||Buffer.from(r.jpeg,'base64'),job.range[0]+i+j);
     }
     if(native&&i+workers<n)next=batch(i+workers);
    }
   },{composition:{fps},frameRange:job.range,rgba:native?width+'x'+height:null},job.output,manifest.encoder||cpu);
   Object.assign(stats,{frameMs:summarize(timings),drawMs:summarize(draw),captureMs:summarize(capture)});
  }finally{
   if(!native)await Promise.all(pages.map(p=>p.evaluate(()=>window.Direct.unload()).catch(()=>{})));
  }
 }
 return {render,dispose};
}
