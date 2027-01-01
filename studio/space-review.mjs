import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {browser as browserPath} from './browser.mjs';
import {loadImage} from '@napi-rs/canvas';

import {probeWebGL,graphicsArgs,gpuEnabled} from './graphics.mjs';

import {readFileSync} from 'node:fs';
import {modelIds} from '../src/model-file.mjs';
import {validateSpace} from '../src/spatial.mjs';
let bundle,cached,device;
export async function closeReview(){
 const old=cached;cached=null;
 await old?.close().catch(()=>{});
}
const decode=images=>Promise.all(images.map(image=>loadImage(Buffer.from(image.split(',')[1],'base64'))));
export async function reviewSpace(w,h,samples,background,cues,details=[]){
 const args=[w,h,samples,background,cues,details];
 if(process.send&&process.argv.includes('--review-session')){
  const images=await new Promise((resolve,reject)=>{
   process.once('message',reply=>reply.error?reject(Error(reply.error)):resolve(reply.images));
   process.send(args);
  });
  return decode(images);
 }
 try{return await decode(await reviewBatch(args))}finally{await closeReview()}
}
export async function reviewBatch([w,h,samples,background,cues,details]){
 if(!Number.isInteger(w)||w<1||w>1920||!Number.isInteger(h)||h<1||h>1920||samples.length>80)throw Error('Invalid review dimensions');
 for(const [ops] of samples)validateSpace(ops);
 if(gpuEnabled()){
  try{return await paint(true,w,h,samples,background,cues,details)}
  catch(error){await closeReview();console.warn('GPU review unavailable, retrying on CPU:',error.message.slice(0,150))}
 }
 return paint(false,w,h,samples,background,cues,details);
}
async function paint(hardware,w,h,samples,background,cues,details){

 const js=bundle??=await build({entryPoints:['src/stage.mjs'],bundle:true,format:'iife',globalName:'MotionSpace',write:false,minify:true});
 if(!cached?.isConnected()||hardware!==device){
  await closeReview();
  cached=await chromium.launch({headless:true,executablePath:browserPath(),args:graphicsArgs(hardware)});
  device=hardware;
 }
 const page=await cached.newPage();
 try{
  if(hardware&&!await page.evaluate(probeWebGL))throw Error('No WebGL2 acceleration');
  await page.route('**/*',route=>route.abort());
  await page.addScriptTag({content:js.outputFiles[0].text});
  const assets=Object.fromEntries(modelIds(samples.map(([ops])=>ops)).map(id=>[id,readFileSync('public/models/'+id+'.glb','base64')]));
  const images=await page.evaluate(args=>window.MotionSpace.preview(...args),[w,h,samples,background,cues,details,assets]);
  return images;
 }finally{await page.close()}
}
