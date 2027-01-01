// Offline integration test. Agent replies are fixtures, but all animation,
// contact sheets and the mobile review panel use the real Studio pipeline.
import {strict as assert} from 'node:assert';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {browser} from './browser.mjs';
import {directShot} from './creative.mjs';
import {sequencePlanner} from './shot-direction.mjs';

const fixtures=[
 ['action','Parry the sword',`
 const k=cinema.strike();
 camera(.23*sin(t*PI),1.27,4.1,0,1.02,0,40);
 sky('#344063','#9c4951',1.42);
 light(-4,6,-4,'#ffc586',2.7,'sun');
 shape('box',0,-.1,0,16,.2,12,'#384968');
 for(const side of [-1,1]){
  const active=side===-1;
  const reach=active?k.reach:.86*k.reach;
  const bend=.056+.16*(active?k.load:k.recoil);
  const tip=[side*.88*(1-k.reach),1.36+(active?.66:-.46)*(1-k.reach),.055];
  fencer(side*1.25,-side,reach,bend,tip,active?'#ff492e':'#21dae5',active?'#713452':'#133356');
 }
 light(0,1.36,.42,'#ffd473',.24+17*Math.max(0,k.shock));`],
 ['racing','The pass',`
 const p=cinema.pass(17,8,1.42),d=p.travel;
 camera(8,3.4,3-6*t,0,.46,0,46);
 sky('#a6c1d4','#f6cd99',1.41);atmosphere('#bed3df',.024);
 shape('box',0,-.105,0,13,.2,90,'#363e4b');
 for(let j=-8;j<9;j++){
  const z=j*5+d%5;
  shape('box',0,0,z,.12,.01,2.45,'#eee9d8');
  shape('box',-4.6,.25,z,.31,.5,4.92,'#dee8f1');
 }
 begin(p.x,0,0,0,p.yaw,p.roll);coupe(d,'#fe5518');end();
 begin(p.rivalX,0,p.gap);coupe(p.rivalTravel,'#d3dbe5');end();`],
 ['documentary','Inspect a schematic crossing',`
 const c=cinema.rail([[3,4,5],[1,5,4],[-1,4,3]],t);
 camera(...c,0,.48,0,41);atmosphere('#a6d8db',.048);sky('#a6d8db');
 shape('box',0,-.14,0,40,.26,40,'#175775');
 for(const d of [-1,1]){
  shape('box',d*3.5,.08,0,5,.23,24,'#95845e');
  for(let j=-2;j<3;j++)shape('cylinder',d*1.4,.56,j*1.42,.24,1.17,.24,'#afb6b8');
 }
 shape('box',0,1.14,0,8,.16,.72,'#ebd2b2');
 label('SCHEMATIC',.5,.145);subject(0,1.15,0,.15);`],
 ['underwater','Glide through the current',`
 const swim=cinema.swim(.81,.54);
 camera(.51,1.2,9.8,0,0,0,32);
 sky('#0e5775','#082038',1.33);atmosphere('#0e5775',.068);
 light(-1,7,3,'#a7eeff',2.35,'sun');
 begin(.6-1.2*t,.09*sin(swim),0,.05,0,.05);whale(swim);end();
 for(let j=0;j<55;j++){
  const p=cinema.current([rand(j)*12-6,rand(j+44)*5-2.5,rand(j+77)*10-5],[-.24,.11,0],j);
  shape('sphere',...p,.035,.035,.035,'#aadbdf');
 }`],
 ['product','Seat a brass spindle',`
 world('gallery-daylight');
 const c=cinema.rail([[3.15,1.9,4.7],[.44,1.45,5.5],[-3,1.9,4.7]],t);
 camera(...c,0,.08,0,37);
 finish('steel');lathe([0,-1.1,.24,-1.1,.24,.89,.19,.98,0,.98],'#8098b2');
 for(let j=0;j<4;j++){
  const q=cinema.separate(j,4);
  begin(0,(j-1.5)*(.28+.45*q),0,0,q,0);
  finish(j%2?'brass':'enamel');
  lathe([.25,-.14,.72,-.14,.78,-.095,.78,.1,.72,.14,.25,.14,.25,-.14],j%2?'#efa646':'#132a48');
  end();
 }`]
];
const e={title:'Studio verification',format:'16x9',fps:30,speechMode:'off',animation:'spatial',
 scenes:fixtures.map(([id,narration])=>({id,narration,chapter:narration,durationSec:2}))};
const planner=sequencePlanner(),reviews=[];
const phase={before:'Lead',action:'Event',after:'Settle',craft:'Detail',feedback:'Fixture only'};
const ask=async(schema,prompt,image)=>{
 if(schema.properties.shots)return {shots:fixtures.map(([genre,subject])=>({genre,subject,
  setup:'Establish the location',action:subject,outcome:'Reveal the result',camera:'Track the subject',light:'Side light',
  detail:'Show material response',continuity:'Hold the new position',movement:genre==='documentary'?'observation':'physical',moment:.5,word:-1}))};
 if(schema.properties.pass){
  assert.match(image,/-review\.png$/);
  const png=readFileSync(image);
  assert.equal(png.readUInt32BE(16),1920);
  assert.equal(png.readUInt32BE(20),1350);
  assert.match(prompt,/higher resolution/);
  assert.match(prompt,/planned event is frame 30/);
  reviews.push(image);
  return {...phase,pass:true};
 }
 const [,title,code]=fixtures[reviews.length];
 return {title,focus:title,beat:title,code};
};
mkdirSync('out/direction-check',{recursive:true});
for(const [index,s] of e.scenes.entries()){
 await directShot({e,index,planner,ask,style:'original',guide:'',direction:e.title,art:{background:'#14304a'},progress:()=>{}});
 const {analysis,hash}=s.motionCode;
 assert.ok([29,30,31].every(f=>analysis.samples.includes(f)));
 assert.equal(analysis.samples.length,12);
 assert.equal(analysis.geometryChanges===0,s.id==='documentary');
 writeFileSync('out/direction-check/'+s.id+'.png',readFileSync('public/motion/'+hash+'-hero.png'));
 console.log(s.id,analysis.geometryChanges,'geometry changes',analysis.samples.join(','));
}
assert.equal(reviews.length,5);
const js=await build({stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
 import React from 'react';
 import {createRoot} from 'react-dom/client';
 import {ShotReview} from './studio/ShotReview.jsx';
 import {MotionQuality} from './studio/settings.jsx';
 createRoot(document.querySelector('main')).render(<><MotionQuality onChange={v=>window.selected=v}/><ShotReview motion={window.motion} showSheet/></>);`},
 bundle:true,format:'iife',write:false});
const b=await chromium.launch({headless:true,executablePath:browser()});
try{
 const page=await b.newPage({viewport:{width:360,height:790}});
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'});
  const prefix='/motion/'+e.scenes[0].motionCode.hash;
  if(url.pathname===prefix+'-loop.mp4')return route.fulfill({contentType:'video/mp4',body:readFileSync('public'+url.pathname)});
  if(url.pathname===prefix+'.png'||url.pathname===prefix+'-review.png')return route.fulfill({contentType:'image/png',body:readFileSync('public'+url.pathname)});
  return route.abort();
 });
 await page.goto('http://localhost/');
 await page.evaluate(m=>window.motion=m,e.scenes[0].motionCode);
 await page.addScriptTag({content:js.outputFiles[0].text});
 await page.getByLabel('Shot direction').waitFor();
 await page.locator('main img').evaluate(el=>el.decode());
 await page.getByText('What the reviewer saw').click();
 await page.getByLabel(/Motion sampling/).selectOption('cinematic');
 assert.equal(await page.evaluate(()=>window.selected),'cinematic');
 await page.getByText(/Motion replay/).click();
 if(e.scenes[0].motionCode.analysis.window.video){
  const replay=page.locator('video');
  assert.ok((await replay.getAttribute('src')).endsWith('-loop.mp4'));
  if(await replay.evaluate(v=>!!v.canPlayType('video/mp4; codecs="avc1.42E01E"'))){
   await replay.evaluate(v=>v.play());
   await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
  }
 }
 assert.equal(await page.locator('figure').count(),3);
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
 assert.equal(await page.getByRole('img',{name:'Frame 30'}).count(),1);
 console.log('Mobile plan and review passed');
}finally{await b.close()}
