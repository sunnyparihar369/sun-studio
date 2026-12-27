import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {makeStage} from '../src/stage.mjs';
import {validateSpace} from '../src/spatial.mjs';
import {actionFrame,approach,checkPlan,planBrief,reviewBrief,planShots,sequencePlanner} from './shot-direction.mjs';
import {motionScan,continuity} from './motion-tools.mjs';
import {compileMotion,directShot,retimeMotion} from './creative.mjs';

const art={background:'#213449',ink:'#ffffff',accent:'#fd6641',direction:'Keep the light low'};
const plan={genre:'racing',subject:'Red car',movement:'physical',setup:'The red car trails',action:'Move into the lead',outcome:'See clear road',
 camera:'Track at axle height',light:'Overcast',detail:'Brake rotors',continuity:'Red car exits left',moment:.54,word:-1};
const feedback={pass:true,before:'Red car trails',action:'The cars draw level',after:'Red moves ahead',craft:'Visible rotors',feedback:'Keep the road visible longer'};
const draft={title:'Last lap',focus:'Pass',beat:'Red takes the lead',code:'const u=moment;'};
const episode=(n=1)=>({format:'16x9',fps:30,animation:'spatial',title:'Race',speechMode:'off',scenes:Array.from({length:n},(_,i)=>({
 id:'s'+i,durationSec:2,narration:'Pass now',chapter:'Track',captions:[{word:'Pass',start:0},{word:'now',start:.75}]}))});
const progress=()=>{};
const compiled=async input=>({frames:input.frames,hash:String(input.actionFrame).padStart(64,'0'),spatial:true,speakers:false,
 analysis:{actionFrame:input.actionFrame,samples:[input.actionFrame-1,input.actionFrame,input.actionFrame+1]}});

test('shot plans are bounded, reject unknown directions and keep a timing fallback',async()=>{
 const e=episode();
 assert.equal(actionFrame(plan,60,30),32);
 assert.equal(actionFrame({...plan,word:1},60,30,[0,.75]),23);
 assert.equal(actionFrame({...plan,word:1},60,30,[0]),32);
 assert.equal(actionFrame({...plan,word:0},60,30,[0]),1);
 for(const invalid of [{moment:1},{moment:NaN},{genre:'constructor'},{movement:'other'},{word:3},{subject:''},{camera:'x'.repeat(361)}])
  assert.throws(()=>checkPlan({...plan,...invalid},e.scenes[0]));
 await assert.rejects(planShots({e,index:0,art},async()=>({shots:[]})),/one plan/);
 for(const [genre,g] of Object.entries(approach)){
  assert.ok(planBrief({...plan,genre},true,22,30).includes(g.direct));
  assert.ok(reviewBrief({...plan,genre},{actionFrame:22,samples:[21,22,23]}).includes(g.inspect));
 }
});

test('one request plans up to eight shots, respects live changes and does not reuse a skipped shot',async()=>{
 const e=episode(12),requests=[],planner=sequencePlanner();
 const ask=async (schema,prompt)=>{
  requests.push(prompt);
  const n=schema.properties.shots.maxItems;
  return {shots:Array.from({length:n},(_,i)=>({...plan,subject:'Car '+i}))};
 };
 const next=(index,direction='left')=>planner({e,art,progress,index,direction},ask);
 for(let i=0;i<8;i++)assert.equal((await next(i)).subject,'Car '+i);
 assert.equal(requests.length,1);
 assert.equal((await next(8)).subject,'Car 0');
 assert.equal((await next(9,'reverse angle')).subject,'Car 0');
 assert.equal((await next(11,'reverse angle')).subject,'Car 0');
 assert.equal(requests.length,4);
 assert.match(requests[2],/reverse angle/);
});

test('the event, adjacent frames, endpoints and an unrelated cut all survive sampling',()=>{
 for(const frames of [15,30,600,3000])for(const cue of [1,Math.floor(frames/2),frames-2]){
  const scan=motionScan();
  for(let i=0;i<frames;i++)scan.add(i,[['camera',i<7?0:100]],false);
  const {samples}=scan.report(frames,30,cue);
  assert.equal(new Set(samples).size,12);
  assert.deepEqual(samples,[...samples].sort((a,b)=>a-b));
  assert.ok([0,cue-1,cue,cue+1,7,frames-1].every(n=>samples.includes(n)));
 }
});

test('shot-specific review drives a repair, stores evidence and retimes even when duration is unchanged',async()=>{
 const e=episode(2),calls=[],inputs=[];
 const replies=[{shots:[{...plan,word:1}]},draft,{...feedback,pass:false,feedback:'Rear wheels slide at frame 23'},draft,feedback];
 await directShot({e,index:0,art,progress,guide:'',direction:'Last lap',ask:async(schema,prompt,image)=>{
  calls.push({schema,prompt,image});return replies.shift();
 },compile:async input=>{inputs.push(input);return compiled(input)}});
 const m=e.scenes[0].motionCode;
 assert.equal(m.attempt,2);
 assert.equal(m.plan.subject,'Red car');
 assert.match(calls[1].prompt,/cinema.pass/);
 assert.match(calls[2].prompt,/22, 23, 24/);
 assert.match(calls[3].prompt,/Rear wheels slide/);
 assert.equal(calls[2].image,calls[3].image);
 assert.equal(m.inspection.craft,feedback.craft);
 assert.equal(continuity(e,1).lastShot.continuity,plan.continuity);
 assert.equal(inputs[0].actionFrame,23);
 assert.equal(inputs[0].physical,true);
 e.scenes[0].captions[1].start=1;
 await retimeMotion(e,compiled);
 assert.equal(m.analysis.actionFrame,30);
 assert.notEqual(m.inspection.hash,m.hash);
 assert.match(m.review,/changed after review/);
});
test('empty evidence cannot silently approve a shot or replace a previously accepted edit',async()=>{
 const e=episode(),s=e.scenes[0];
 s.motionCode={code:'accepted',hash:'before'};
 const old=structuredClone(s);
 await assert.rejects(directShot({e,index:0,art,progress,compile:compiled,
  ask:async schema=>schema.properties.shots?{shots:[plan]}:schema.properties.pass?{...feedback,action:'  '}:draft}),/failed visual review/);
 assert.deepEqual(s,old);
});
test('an incomplete review gets a second look at the same render without regenerating the code',async()=>{
 const e=episode(),reviews=[];
 let compilations=0;
 await directShot({e,index:0,art,progress,compile:input=>{compilations++;return compiled(input)},
  ask:async (schema,prompt,image)=>{
   if(schema.properties.shots)return {shots:[plan]};
   if(!schema.properties.pass)return draft;
   reviews.push(image);
   return reviews.length===1?{...feedback,craft:''}:feedback;
  }});
 assert.equal(compilations,1);
 assert.equal(reviews.length,2);
 assert.equal(reviews[0],reviews[1]);
 assert.equal(e.scenes[0].motionCode.inspection.craft,feedback.craft);
});

test('physical action cannot be simulated by lighting, labels or camera alone',async()=>{
 const input={format:'16x9',spatial:true,frames:24,fps:30,actionFrame:11,physical:true,background:'#123456',
  code:"camera(1+t,0,4,0,0,0);light(0,2,3,'#ffffff',1+t);shape('box',0,0,0,1,1,1,t>.5?'#aabbcc':'#fff',0,0,0,t);"};
 await assert.rejects(compileMotion(input),/no changing geometry/);
 await assert.rejects(compileMotion({...input,actionFrame:25}),/Invalid action frame/);
 await assert.rejects(compileMotion({...input,code:"camera(0,0,5,0,0,0);cineLens(.2,.6,0,t);"}),/no changing geometry/);
});

test('portrait 2D motion obeys cue timing and produces a high-resolution review with two detail views',async()=>{
 const input={format:'9x16',background:'#152738',fps:30,frames:31,actionFrame:12,
  code:"const p=cinema.rail([[10,400],[270,520],[480,360]]); const k=cinema.strike(); const r=cinema.pass(); circle(p[0],p[1],35+30*k.reach,'#fa5'); circle(240+r.gap*40,200,24,'#fff');"};
 const m=await compileMotion(input);
 const path='public/motion/'+m.hash;
 assert.deepEqual(m.analysis.detailFrames,[12,30]);
 const board=readFileSync(path+'-review.png');
 assert.equal(board.readUInt32BE(16),1080);
 assert.equal(board.readUInt32BE(20),2400);
 const frames=JSON.parse(gunzipSync(readFileSync(path+'.json.gz')));
 assert.equal(frames[12][0][3],65);
 assert.equal(frames[12][1][1],240);
 assert.ok(frames[0][1][1]<240&&frames[30][1][1]>240);
 assert.notEqual((await compileMotion({...input,actionFrame:18})).hash,m.hash);
});

test('turned profiles cache geometry, respect haze and reject malformed or excessive geometry',()=>{
 const cam=['camera',0,1,4,0,0,0,42],part=['lathe',[.2,-1,.6,0,.2,1],'#345678'],fog=['atmosphere','#124578',.09];
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),stage=makeStage();
 scene.add(stage.root);
 const update=ops=>stage.update(scene,camera,validateSpace([cam,...ops]),0,[],'#101020');
 update([fog,part]);
 const mesh=stage.root.children.find(obj=>obj.isMesh);
 assert.ok(mesh.geometry.isBufferGeometry);
 assert.equal(scene.fog.density,.09);
 const before=mesh.geometry;
 update([part]);
 assert.equal(mesh.geometry,before);
 assert.notEqual(scene.fog.density,.09);
 update([['lathe',[.2,-1,.8,0,.2,1],'#ffffff']]);
 assert.notEqual(mesh.geometry,before);
 stage.dispose();
 for(const profile of [[-1,0,.4,1,0,1],[0,0,0,0,1,2],[0,0,1,2,3],Array(50).fill(.5)])
  assert.throws(()=>validateSpace([cam,['lathe',profile,'#fff']]),/lathe/);
 assert.throws(()=>validateSpace([cam,...Array(9).fill(part)]),/lathe/);
 assert.throws(()=>validateSpace([cam,part,fog,fog]),/atmosphere/);
 assert.throws(()=>validateSpace([cam,part,['atmosphere','#fff',2]]),/atmosphere/);
});
