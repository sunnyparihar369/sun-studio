import {test} from 'node:test';
import assert from 'node:assert/strict';
import {armIssues,checkArm,gripPoint,handShape,poseArm} from '../src/cinema/arm-rig.mjs';
import {compileMotion} from './creative.mjs';

const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-6,actual+' vs '+expected);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const down=([x,y],[u,v])=>Math.atan2(x-u,v-y);
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));

test('Palm contact survives both elbow branches and arbitrary forearm headings',()=>{
 for(const side of [-1,1])for(let i=0;i<36;i++){
  const t=i*Math.PI/18;
  const arm=poseArm([0,0],gripPoint([0,0],[135,0],t),gripPoint([0,0],[0,90*side],t),
   {flex:.125*side,side,preset:'rest',upperDepth:19,lowerDepth:-48});
  checkArm(arm);
  close(distance(arm.contact,arm.target),0);
  close(Math.hypot(distance(arm.shoulder,arm.elbow),19),113);
  close(Math.hypot(distance(arm.elbow,arm.wrist),48),107);
  close(turn(arm.angle-down(arm.elbow,arm.wrist)),.125*side);
  assert.equal(arm.bend,side)
 }
});

test('A folded wrist cannot pass on arm length alone',()=>{
 const arm=poseArm([20,30],[125,130],[5,152]);
 const bad={...arm,angle:arm.angle+Math.PI/3};
 assert.throws(()=>checkArm(bad),/wrist rotation/);
 assert.throws(()=>checkArm({...arm,wrist:[20,20]}),/arm length/);
 const requested=poseArm([20,30],[125,130],[5,152],{flex:1,preset:'rest'});
 close(requested.flex,12*Math.PI/180);
 assert.throws(()=>checkArm(requested),/wrist limit/)
});

test('Elbow and shoulder limits and unreachable contacts return diagnostics',()=>{
 const s=[0,0],t=[90,70],p=[0,70];
 for(const [key,value] of [['elbow',[0,.2]],['shoulder',[-.01,.01]]]){
  const a=poseArm(s,t,p,{[key+'Range']:value});
  assert(a.limited.includes(key));
  assert(a.error>1)
 }
 for(const point of [[0,0],[.001,0],[500,100]]){
  const a=poseArm(s,point,p);
  assert(Number.isFinite(a.angle)&&a.error>1);
  assert.throws(()=>checkArm(a),/contact missed/)
 }
 assert.throws(()=>poseArm(s,t,p,{upperDepth:113}),/dimensions/);
 assert.throws(()=>poseArm(s,t,p,{elbowRange:[1,0]}),/limits/);
 assert.throws(()=>poseArm(s,[NaN,0],p),/finite/)
});

test('Same-depth checks cover crossing arms, the head, and an intentional grip',()=>{
 const a=poseArm([0,0],[245,0],[0,30]);
 const wall={a:[170,-50],b:[170,50],name:'edge'};
 const head={a:[232,18],radius:13,name:'head'};
 const body={a:[232,18],radius:13,parts:['upper']};
 assert.throws(()=>checkArm(a,[wall]),/forearm intersects edge/);
 assert.deepEqual(armIssues(a,[head],{radii:[0,0,6]}),['palm intersects head']);
 assert.deepEqual(armIssues(a,[body],{radii:[6,6,6]}),[]);
 checkArm(a,[{a:[25,10],radius:5}],{radii:[5,5,5]})
});

test('Finger presets and rotated grip offsets are deterministic',()=>{
 for(const style of ['pinch','grip','rest','open','drape']){
  const h=handShape(style);
  assert.equal(h.fingers.length,4);
  assert.equal(h.curl.length,5);
  assert(h.fingers.every(f=>f.length>0));
  assert(handShape(style,.2).fingers[2].length<h.fingers[2].length)
 }
 assert.throws(()=>handShape('constructor'));
 for(const side of [1,-1]){
  const palm=[74,32],center=gripPoint(palm,[102,-74],.18,.4,side);
  close(distance(gripPoint(center,[-102,74],.18,.4,side),palm),0)
 }
});

test('The isolated 2D worker uses the controls and identifies a bad contact by frame',async()=>{
 const input={format:'9x16',fps:30,frames:24,background:'#090d26',speechMode:'off'};
 const code=`
 const target=rig2D.point([254,410],[48,0],t*3);
 const a=rig2D.arm([151,340],target,[136,553],{preset:'pinch',flex:-.1});
 rig2D.check(a);
 line(...a.shoulder,...a.elbow,32,'#ef4040');
 line(...a.elbow,...a.wrist,22,'#ffe677');
 line(...a.wrist,...a.contact,22,'#ff7777');
 circle(...a.contact,29,'#fb823a');`;
 const result=await compileMotion({...input,code});
 assert.equal(result.frames,input.frames);
 await assert.rejects(compileMotion({...input,code:code.replace('check(a)','check(a,t>.5?[{a:a.contact,radius:10,name:"face"}]:[])')}),/Frame 12.*intersects face/)
});
