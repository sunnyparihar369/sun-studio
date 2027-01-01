// A private IPC worker in Studio, a one-shot worker for the CLI.
import {readFileSync,writeFileSync,copyFileSync,renameSync,rmSync,cpSync,mkdirSync,mkdtempSync,lstatSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {browser as installedChrome} from '../studio/browser.mjs';
import {probeWebGL} from '../studio/graphics.mjs';
import {encodeFrames} from './encode-frames.mjs';
import {eligible,capacity,summarize} from './render-policy.mjs';
import {directRenderer} from './fast-stage.mjs';
import {serveWorker} from '../studio/worker-pool.mjs';

let revision,serveUrl,browser,mode,device,direct=directRenderer();
const ms=start=>Math.round((performance.now()-start)*100)/100;
async function closeBrowser(){
 const old=browser;browser=null;
 if(old)await old.close({silent:true}).catch(()=>{});
}
async function release(){
 await Promise.all([closeBrowser(),direct.dispose()]);
 direct=directRenderer();
 if(serveUrl)rmSync(serveUrl,{recursive:true,force:true});
 serveUrl=null;
}
async function compositor(manifest,props,hardware,profile){
 const {openBrowser,selectComposition,renderMedia,renderFrames}=await import('@remotion/renderer');
 if(!serveUrl){
  const t=performance.now();
  const {bundle}=await import('@remotion/bundler');
  const empty=mkdtempSync(join(tmpdir(),'sun-empty-'));
  try{serveUrl=await bundle({entryPoint:resolve('src/index.ts'),publicDir:empty,symlinkPublicDir:false})}
  finally{rmSync(empty,{recursive:true,force:true})}
  profile.bundleMs=ms(t);
 }
 // Bundle code is reusable. Serve only this request's staged files.
 const folder=join(serveUrl,'public');
 mkdirSync(folder,{recursive:true});
 if(lstatSync(folder).isSymbolicLink())throw Error('Unexpected shared public directory');
 cpSync(manifest.publicDir,folder,{recursive:true});
 const chromiumOptions=manifest.spatial?{gl:hardware?'angle':'swangle'}:{};
 const executable=hardware&&installedChrome();
 const launch=executable?{browserExecutable:executable,chromeMode:'chrome-for-testing'}:{};
 const key=JSON.stringify([chromiumOptions,launch]);
 if(!browser||mode!==key){
  await closeBrowser();
  const t=performance.now();
  browser=await openBrowser('chrome',{...launch,chromiumOptions});mode=key;
  device=manifest.spatial?'SwiftShader':'Chromium';
  if(hardware){
   const page=await browser.newPage({context:null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:null,onLog:()=>{}});
   device=await page.evaluate(probeWebGL);
   await page.close();
   if(!device)throw Error('No accelerated WebGL2 device');
  }
  profile.browserMs=ms(t);
 }
 profile.device=device;
 const common={...launch,serveUrl,inputProps:props,puppeteerInstance:browser,chromiumOptions};
 const composition=await selectComposition({...common,id:manifest.compositionId});
 return async(job,stats)=>{
  const {width,height}=composition;
  const workers=manifest.concurrency||Math.min(job.spatial?1:2,capacity(width,height,job.spatial));
  const options={...common,composition,muted:true,concurrency:workers,frameRange:job.range};
  const t=performance.now(),times=[];
  let last=t,frames=0;
  stats.workers=workers;stats.backend='remotion';
  console.log('[render] Remotion · '+device+' · '+workers+' worker(s)');
  if(manifest.encoder)await encodeFrames(renderFrames,options,job.output,manifest.encoder);
  else await renderMedia({...options,codec:'h264',outputLocation:job.output,overwrite:true,
   onProgress:progress=>{
    if(progress.renderedFrames>frames){
     const now=performance.now();
     stats.firstFrameMs??=ms(t);
     if(frames)times.push((now-last)/(progress.renderedFrames-frames));
     last=now;frames=progress.renderedFrames;
    }
   }});
  if(times.length)stats.progressIntervalMs=summarize(times);
 };
}

async function run(path){
 const begin=performance.now(),manifest=JSON.parse(readFileSync(path,'utf8'));
 const {jobs,props,compositionId}=manifest;
 const input=JSON.parse(readFileSync(props,'utf8')),e=input.episode;
 const q=e.quality||1080,w=({480:854,720:1280,1080:1920,2160:3840})[q];
 const [width,height]=compositionId==='FinanceShort9x16'?[q,w]:[w,q];
 const profile={warm:revision===jobs[0].revision,scenes:[]};
 if(!profile.warm){await release();revision=jobs[0].revision}
 let fallback,hardware=manifest.spatial&&manifest.gpu!=='cpu';
 try{
  for(const [i,job] of jobs.entries()){
   const t=performance.now(),shot=e.scenes[job.index],frames=job.range[1]-job.range[0]+1;
   const stats={id:job.id,frames};
   profile.scenes.push(stats);
   console.log('[render] '+(i+1)+'/'+jobs.length+' · '+job.id);
   let ready=false;
   if(manifest.backend!=='remotion'&&job.local&&width&&height&&eligible(shot,frames)&&(!job.spatial||hardware)){
    try{
     await direct.render({job,shot,manifest,width,height,fps:e.fps||30,projectId:e.id,stats});
     ready=true;
    }catch(error){
     console.warn('[render] Direct playback failed, using Remotion · '+error.message.slice(0,240));
     stats.fallback='direct';await direct.dispose();
    }
   }
   if(!ready){
    try{
     fallback??=await compositor(manifest,input,hardware,profile);
     await fallback(job,stats);
    }catch(error){
     if(!hardware&&!profile.warm)throw error;
     console.warn('[render] Restarting the compositor · '+error.message.slice(0,240));
     hardware=false;stats.fallback='software';
     await closeBrowser();
     fallback=await compositor(manifest,input,false,profile);
     await fallback(job,stats);
    }
   }
   const tmp=job.cached+'.'+process.pid+'.part';
   copyFileSync(job.output,tmp);
   renameSync(tmp,job.cached);
   stats.totalMs=ms(t);
  }
  profile.totalMs=ms(begin);
  profile.workerPeakMiB=Math.round(process.resourceUsage().maxRSS/1024);
  writeFileSync(manifest.profile,JSON.stringify(profile));
 }finally{
  if(serveUrl)rmSync(join(serveUrl,'public'),{recursive:true,force:true});
 }
}
if(process.send)serveWorker(run,release);
else try{await run(process.argv[2])}finally{await release()}
