// Measure repeats on the same shot, at the same frame, with readback.
// This measures the local WebGL stage rather than FFmpeg or browser startup.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {graphicsArgs,gpuEnabled,probeWebGL} from './graphics.mjs';
import {browser} from './browser.mjs';
import {build} from 'esbuild';
import {qualityModes} from '../src/cinema/sampling.mjs';
import {validateSpace} from '../src/spatial.mjs';
const root='out/sun-cinema-proof/';
const episode=JSON.parse(readFileSync(root+'episode.json','utf8'));
const shot=episode.scenes[0];
assert.match(shot.motionCode.hash,/^[0-9a-f]{64}$/);
const frames=JSON.parse(gunzipSync(readFileSync('public/motion/'+shot.motionCode.hash+'.json.gz')));
const track=frames.slice(43,46).map(validateSpace);
const js=await build({entryPoints:['src/stage.mjs'],bundle:true,format:'iife',globalName:'Stage',write:false,minify:true});
const ctx=await chromium.launch({headless:true,executablePath:browser(),args:graphicsArgs(gpuEnabled())});
try{
 const page=await ctx.newPage(),errors=[];
 console.log('Renderer',await page.evaluate(probeWebGL)||'software');
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/*',route=>route.abort());
 await page.addScriptTag({content:js.outputFiles[0].text});
 const results=await page.evaluate(({track,modes})=>{
  const canvas=document.createElement('canvas'),renderer=Stage.createPlayer(canvas);
  const render=(quality,frame=1)=>{
   renderer.paint(track,frame,(43+frame)/30,30,quality,[],[],'#17263c',480,270);
   return canvas.toDataURL();
  };
  try{
   render('live');render('draft');
   const rows=[];
   for(const quality of modes){
    const start=performance.now(),image=render(quality);
    rows.push({quality,ms:Math.round(performance.now()-start),image});
   }
   render('live',0);
   if(render('draft')!==rows.find(r=>r.quality==='draft').image)throw Error('Seek changed sampled output');
   return rows;
  }finally{renderer.dispose()}
 },{track,modes:Object.keys(qualityModes)});
 assert.deepEqual(errors,[]);
 assert.equal(new Set(results.map(r=>r.image)).size,results.length);
 for(const {quality,ms,image} of results){
  const data=Buffer.from(image.split(',')[1],'base64');
  assert.ok(data.length>5000);
  writeFileSync(root+quality+'.png',data);
  console.log(quality,qualityModes[quality]+'×',ms+' ms');
 }
 writeFileSync(root+'timings.json',JSON.stringify(results.map(({quality,ms})=>({quality,ms}))));
}finally{await ctx.close()}
