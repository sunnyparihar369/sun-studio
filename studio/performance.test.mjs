import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {validateSpace} from '../src/spatial.mjs';
import {perform,profile,expression,settle} from '../src/cinema/performance.mjs';
import {qualityModes,sampleCount,samples,compatible} from '../src/cinema/sampling.mjs';
import {castBook,dressCast} from './motion-tools.mjs';
import {motionAudit} from './motion-audit.mjs';
import {compileMotion,animateShot} from './creative.mjs';
import {specification} from './spec.mjs';
const cam=['camera',0,1,4,0,1,0,40];
const at=x=>[cam,['actor',{x,leftHand:[x,1,0]}]];
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);

test('Every shutter and aperture is centered and stays within its frame',()=>{
 const track=[at(-.1),at(0),at(.1)];
 for(const [mode,n] of Object.entries(qualityModes)){
  assert.equal(sampleCount(mode),n);
  const list=[...samples(track,1,1,60,mode)];
  assert.equal(list.length,n);
  for(const {x,y,time,ops} of list){
   assert.ok(Math.hypot(x,y)<=1);
   assert.ok(Math.abs(1-time)<.5/60);
   close(ops[1][1].x,(time-1)*6);
   close(ops[1][1].leftHand[0],(time-1)*6);
  }
  for(const k of ['x','y','u','v'])close(list.reduce((sum,s)=>sum+s[k],0),0);
 }
 const paused=[...samples(track,1,1,30,'draft',[1,2])];
 assert.ok(paused.every(s=>s.ops===track[1]));
 assert.ok(compatible([['chase',3,.2]],[['chase',3,.3]]));
 assert.ok(!compatible([['chase',3,.2]],[['chase',4,.2]]));
 assert.ok(!compatible(at(0),[cam]));
 assert.throws(()=>sampleCount('constructor'));
 assert.throws(()=>specification({format:'16x9',renderMode:'max'}));
 assert.throws(()=>specification({format:'16x9',refinement:1}));
});

test('Lighting, materials and performance controls accept only bounded data',()=>{
 const rig=['actor',{leftCurl:[0,.1,.5,.6,1],rightRoll:.4,leftPlant:true}];
 validateSpace([cam,rig,['film',{focus:4,aperture:.025,shutter:.52}],['beam',1,4,0,1,0,1,'#fe7',46,.4,.7],
  ['weather','rain',.6,1],['finish','linen'],['finish','rainstone'],['finish','brushed']]);
 for(const row of [['film',{focus:0}],['film',{grain:8}],['film',{shader:'x'}],['film',{constructor:0}],
   ['weather','snow',2,0],['weather','snow',.8,Infinity],['beam',1,1,0,1,1,0,'#fff',1,.6,.2],
   ['actor',{rightCurl:[0,1]}],['actor',{leftPlant:1}]]){
  assert.throws(()=>validateSpace([cam,rig,row]));
 }
 assert.throws(()=>validateSpace([cam,rig,['film',{}],['film',{}]]));
 assert.throws(()=>expression('constructor'));
 assert.ok(expression('surprise').jawOpen>0);
 assert.equal(settle(-.01),0);
});
test('Actual planted shoes stay fixed in world space and in a 2D profile at 60 fps',()=>{
 for(const move of ['idle','walk','run','crouch','jump','reach','wave']){
  const audit=motionAudit({spatial:true,fps:60});
  let hold={},count=0;
  for(let i=0;i<121;i++){
   const p=perform(move,i/60,{x:.8,z:-2,yaw:.85,scale:.72});
   const ops=[cam,['actor',p]];
   validateSpace(ops);audit.add(i,ops);
   const q=profile(perform(move,i/60),[100,520],185,-1);
   for(const side of ['left','right']){
    const {ankle,knee,planted}=q[side];
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    close(distance(ankle,knee),185*.386);close(distance(knee,q.hip),185*.398);
    if(planted&&hold[side]){close(distance(hold[side],ankle),0);count++}
    hold[side]=planted?ankle:null;
   }
  }
  assert.ok(count>20);
  assert.deepEqual(audit.result().issues,[]);
 }
});
test('Recurring actors retain appearance across edits while gestures and poses remain free',()=>{
 const first={castId:'guard',shirt:'#456',haircut:'bun',scale:.9,leftElbow:.6};
 const book=new Map();dressCast([['actor',first]],book);
 const saved=castBook([{motionCode:{identities:[...book.values()]}}]);
 const copy={castId:'guard',shirt:'#fff',leftElbow:1.2,haircut:'bald'};
 dressCast([['actor',copy]],new Map(saved.map(style=>[style.castId,style])));
 assert.equal(copy.leftElbow,1.2);assert.equal(copy.scale,.9);assert.equal(copy.shirt,'#456');assert.equal(copy.haircut,'bun');
 assert.throws(()=>dressCast([['actor',copy],['actor',copy]],book),/different castId/);
 assert.throws(()=>validateSpace([cam,['actor',{castId:'../path'}]]));
});
test('Rig audit inspects actual world transforms, contact, limits, arm reach and solid props',()=>{
 const audit=motionAudit({spatial:true,fps:30});
 const ops=x=>[cam,['begin',x,0,0,0,.2,0,1],['actor',{rightHand:[-2,1,0],leftPlant:true,leftWrist:1.8}],
  ['shape','box',.108,.097,0,.31,.22,.55,'#ffe',0,0,0,0],['end']];
 audit.add(0,ops(0));audit.add(1,ops(.1));
 const notes=audit.result().issues;
 for(const name of ['reach','intersection','contact','limit'])assert.ok(notes.some(n=>n.kind===name),name);
 assert.ok(notes.some(n=>n.kind==='contact'&&n.blocking));
 const isolated=motionAudit({spatial:true,fps:30});
 isolated.add(0,ops(0));isolated.add(1,ops(.1),[['cut']]);
 assert.deepEqual(isolated.result().cutFrames,[1]);
 assert.ok(!isolated.result().issues.some(n=>n.kind==='contact'));
});
test('Shared performance math executes in QuickJS and annotation cuts survive in the review',async()=>{
 const input={code:"const p=profile(perform('run',seconds),[120,390],180);if(i===10)shotCut();line(...p.hip,...p.right.knee,30,'#fdc');circle(...p.right.ankle,24,'#ace')",
  format:'16x9',frames:21,actionFrame:10,fps:30,background:'#121321'};
 const result=await compileMotion(input);
 assert.deepEqual(result.analysis.audit.cutFrames,[10]);
 assert.equal(result.analysis.window.last,20);
 assert.equal(result.analysis.window.holds,0);
 const data=JSON.parse(gunzipSync(readFileSync('public/motion/'+result.hash+'.json.gz')));
 assert.equal(data[10].length,2);
});
test('Expanded review is opt-in and stops immediately on a pass',async()=>{
 let attempts=0;
 const ask=async schema=>schema.properties.pass?{pass:++attempts===4,feedback:'Check the supporting foot'}:
  {code:'circle(t*300,20,14,"#fff")',beat:'Move',title:'A',focus:'B'};
 const e={format:'16x9',fps:30,animation:'creative',scenes:[{durationSec:1,narration:'Test'}]};
 const args={e,index:0,style:'original',guide:'',art:{background:'#112233'},ask,
  compile:async()=>({analysis:{},hash:'a'.repeat(64),frames:30})};
 await assert.rejects(animateShot(args),/failed visual review/);
 assert.equal(attempts,3);attempts=0;e.refinement=true;
 await animateShot(args);assert.equal(attempts,4);assert.equal(e.scenes[0].motionCode.attempt,4);
});
