import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {browser as browserPath} from './browser.mjs';
import {loadImage} from '@napi-rs/canvas';

export async function reviewSpace(w,h,samples,background,cues,details=[]){

 const js=await build({entryPoints:['src/stage.mjs'],bundle:true,format:'iife',globalName:'MotionSpace',write:false,minify:true});
 const browser=await chromium.launch({headless:true,executablePath:browserPath(),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route('**/*',route=>route.abort());
  await page.addScriptTag({content:js.outputFiles[0].text});
  const images=await page.evaluate(args=>window.MotionSpace.preview(...args),[w,h,samples,background,cues,details]);
  return Promise.all(images.map(image=>loadImage(Buffer.from(image.split(',')[1],'base64'))));
 }finally{await browser.close()}
}
