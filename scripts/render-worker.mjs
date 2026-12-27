// One bundle, one browser and a bounded number of tabs for every cache miss.
import {readFileSync,copyFileSync,renameSync,rmSync} from 'node:fs';
import {bundle} from '@remotion/bundler';
import {openBrowser,selectComposition,renderMedia} from '@remotion/renderer';
import {resolve} from 'node:path';
const {jobs,compositionId,publicDir,props,concurrency,spatial}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const inputProps=JSON.parse(readFileSync(props,'utf8'));
const serveUrl=await bundle({entryPoint:resolve('src/index.ts'),publicDir});
let browser;
try{
 const chromiumOptions=spatial?{gl:'swangle'}:{};
 browser=await openBrowser('chrome',{chromiumOptions});
 const common={serveUrl,inputProps,puppeteerInstance:browser,chromiumOptions};
 const composition=await selectComposition({...common,id:compositionId});
 for(const [i,job] of jobs.entries()){
  console.log('[render] '+(i+1)+'/'+jobs.length+' · '+job.id);
  await renderMedia({...common,composition,codec:'h264',muted:true,concurrency,
   frameRange:job.range,outputLocation:job.output,overwrite:true});
  const tmp=job.cached+'.'+process.pid+'.part';
  copyFileSync(job.output,tmp);
  renameSync(tmp,job.cached);
 }
}finally{
 try{await browser?.close({silent:true})}finally{rmSync(serveUrl,{recursive:true,force:true})}
}
