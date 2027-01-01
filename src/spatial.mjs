import {worldNames} from './doorless/worlds.mjs';
import {finishes} from './explainer.mjs';
// Closed data boundary between the isolate, the preview worker and Three.js.
const ranges={focus:[.05,300],aperture:[0,.15],shutter:[0,1],exposure:[.2,4],bloom:[0,1],warmth:[-1,1],grain:[0,.1],contrast:[.5,1.6]};
const colors=new Set(['skin','hair','shirt','pants','shoes','trim']);
const axes=new Set(['leftHand','rightHand','leftFoot','rightFoot','leftPoint','rightPoint']);
const angles=new Set(['leftPitch','rightPitch','hipLift','hipShift','secondary','squint','jawOpen','leftRoll','rightRoll','leftWrist','rightWrist','leftGrip','rightGrip','x','y','z','yaw','scale','lean','twist','sway','look','nod','tilt','brow','smile','blink','stride','walk','crouch','gazeX','gazeY','leftArm','rightArm','leftElbow','rightElbow','leftSpread','rightSpread','leftThigh','rightThigh','leftKnee','rightKnee','leftOpen','rightOpen']);
const hex=x=>typeof x==='string'&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(x);
const num=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1000;
const vec=(a,n=3)=>Array.isArray(a)&&a.length===n&&a.every(num);
const check=(ok,message)=>{if(!ok)throw Error(message)};
function validateActor(p){
 check(p&&typeof p==='object'&&!Array.isArray(p),'actor takes one object');
 for(const [k,v] of Object.entries(p)){
  const valid=k==='castId'?typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(v):k==='leftCurl'||k==='rightCurl'?vec(v,5)&&v.every(n=>n>=0&&n<=1):
   ['leftPlant','rightPlant'].includes(k)?typeof v==='boolean':colors.has(k)?hex(v):axes.has(k)?vec(v):angles.has(k)?num(v):
   ['speak','glasses'].includes(k)?typeof v==='boolean':
   k==='haircut'&&['short','bun','curls','bald'].includes(v);
  check(valid,'Unsupported actor parameter or value: '+k);
 }
 check(p.scale==null||p.scale>.05&&p.scale<=10,'Invalid actor scale');
}
export function validateSpace(ops){
 check(Array.isArray(ops)&&ops.length<=550,'Use up to 550 3D operations');
 let models=0,worlds=0,labels=0,subjects=0,actors=0,cameras=0,groups=0,triangles=0,lights=0,items=0,speakers=0,lenses=0;
 let turned=0,haze=0,weather=0,film=0,beams=0;
 for(const row of ops){
  check(Array.isArray(row),'Invalid 3D command');
  const [op,...a]=row;
  switch(op){
   case 'film':{
    const p=a[0];
    check(++film===1&&a.length===1&&p&&typeof p==='object'&&!Array.isArray(p)&&
      Object.entries(p).every(([k,v])=>Object.hasOwn(ranges,k)&&num(v)&&v>=ranges[k][0]&&v<=ranges[k][1]),
      'Use one film object with valid focus, aperture, shutter, exposure, contrast, warmth, grain and bloom');
    break;
   }
   case 'weather':
    check(++weather===1&&a.length===3&&['rain','snow','dust'].includes(a[0])&&num(a[1])&&a[1]>=0&&a[1]<=1&&num(a[2])&&Math.abs(a[2])<=12,
      'Use weather(rain, snow or dust, density 0–1, wind -12 to 12)');break;
   case 'beam':
    check(++beams===1&&!groups&&a.length===10&&vec(a.slice(0,6),6)&&hex(a[6])&&num(a[7])&&a[7]>=0&&a[7]<=120&&
      num(a[8])&&a[8]>=.04&&a[8]<=1.4&&num(a[9])&&a[9]>=0&&a[9]<=2&&Math.hypot(a[0]-a[3],a[1]-a[4],a[2]-a[5])>.01,
      'Use one world-space beam(x,y,z,tx,ty,tz,color,power 0–120,half angle .04–1.4,mist 0–2)');break;
   case 'world':check(++worlds===1&&a.length===1&&worldNames.includes(a[0]),'Use one supported lighting world');break;
   case 'atmosphere':
    check(++haze===1&&a.length===2&&hex(a[0])&&num(a[1])&&a[1]>=0&&a[1]<=.25,'Use one atmosphere with hex color and density 0–0.25');break;
   case 'lathe':{
    const [points,color]=a;
    check(++turned<=8&&a.length===2&&hex(color)&&Array.isArray(points)&&points.length>=6&&points.length<=48&&points.length%2===0&&
     points.every((v,i)=>num(v)&&(i%2||v>=0))&&points.some((v,i)=>i%2===0&&v>0)&&
     points.every((v,i)=>i%2||i<2||points[i-2]!==v||points[i-1]!==points[i+1]),
     'Use up to 8 lathe parts with 3–24 distinct consecutive radius and height pairs and a hex color');
    items++;break;
   }
   case 'finish':check(a.length===1&&typeof a[0]==='string'&&Object.hasOwn(finishes,a[0]),'Unknown material finish');break;
   case 'subject':check(++subjects<=8&&vec(a,4)&&a[3]>=.01&&a[3]<=50,'Expected subject(x,y,z,radius)');break;
   case 'label':
    check(++labels<=6&&a.length===6&&typeof a[0]==='string'&&a[0].trim()&&a[0].length<=60&&!/[\x00-\x1f]/.test(a[0])&&
     vec(a.slice(1,4))&&a[1]>=0&&a[1]<=1&&a[2]>=0&&a[2]<=1&&a[3]>=15&&a[3]<=60&&hex(a[4])&&hex(a[5]),'Invalid label. Use text, normalized x/y, size 15–60, two hex colors');break;
   case 'camera':
    check(++cameras===1&&vec(a,7)&&a[6]>=14&&a[6]<=100&&Math.hypot(a[0]-a[3],a[1]-a[4],a[2]-a[5])>.05,'One perspective camera with a target and field of view 14–100 required');break;
   case 'sky':check(a.length===3&&hex(a[0])&&hex(a[1])&&num(a[2])&&a[2]>=0&&a[2]<=5,'sky colors and fill intensity');break;
   case 'light':check(++lights<=5&&a.length===6&&vec(a.slice(0,3))&&hex(a[3])&&num(a[4])&&a[4]>=0&&a[4]<=80&&['sun','point'].includes(a[5]),'Expected up to five lights');break;
   case 'cineLens':
    check(++lenses===1&&vec(a,6)&&a.every((v,i)=>i===3?Math.abs(v)<=2:v>=0&&v<=1),'Use one cineLens with normalized controls and a light sweep between -2 and 2');
    items++;break;
   case 'model':
    check(++models<=4&&a.length===4&&typeof a[0]==='string'&&/^[a-f0-9]{64}$/.test(a[0])&&Number.isInteger(a[1])&&a[1]>=-1&&a[1]<128&&Number.isFinite(a[2])&&a[2]>=0&&a[2]<=3600&&Array.isArray(a[3])&&a[3].length<=64&&a[3].every(v=>num(v)&&v>=0&&v<=1),'Invalid imported model, clip, time or morph weights');
    items++;break;
   case 'actor':
    check(a.length===1&&++actors<=6,'Use up to six actors');
    validateActor(a[0]);if(a[0].speak)check(++speakers<=1,'Only one actor can speak per frame');items++;break;
   case 'begin':check(++groups<=12&&vec(a,7)&&a[6]>0&&a[6]<=30,'Invalid group transform');break;
   case 'end':check(a.length===0&&--groups>=0,'Unmatched end');break;
   case 'mesh':
    check(a.length===2&&Array.isArray(a[0])&&a[0].length>=9&&a[0].length%9===0&&a[0].every(num)&&hex(a[1])&&(triangles+=a[0].length/9)<=1500,'Use a flat xyz triangle list and hex color');items++;break;
   case 'shape':
    check(a.length===12&&['box','round','sphere','cylinder','cone','torus'].includes(a[0])&&vec(a.slice(1,7),6)&&a.slice(4,7).every(v=>v>0)&&hex(a[7])&&vec(a.slice(8,12),4)&&a[11]>=0&&a[11]<=5,'Invalid shape. Use positive dimensions, hex color, three rotation angles and glow 0–5');items++;break;
   default:throw Error('Unknown 3D operation');
  }
 }
 check(cameras&&items&&groups===0,'Need one camera, visible subjects and balanced groups');
 return ops;
}

// Nine mouth positions ordered A through H, then silence.
export const visemes={A:[.073,.003,0],B:[.078,.018,.84],C:[.085,.043,.4],D:[.072,.077,.28],E:[.048,.053,.14],F:[.031,.03,0],G:[.067,.017,.65],H:[.08,.051,.33],X:[.061,.003,0]};
export function mouthAt(cues,time){
 const rest=visemes.X;
 if(!cues?.length||time<0)return rest;
 let low=0,high=cues.length;
 while(low<high){const mid=(low+high)>>1;if(cues[mid].start<=time)low=mid+1;else high=mid}
 const cue=cues[low-1];
 if(!cue||time>=cue.end)return rest;
 const current=visemes[cue.value]||rest;
 const before=cues[low-2],after=cues[low];
 const blend=(target,p)=>current.map((x,i)=>x+(target[i]-x)*p);
 const ramp=Math.min(.042,(cue.end-cue.start)/2);
 if(time-cue.start<ramp){
  const contiguous=before&&Math.abs(before.end-cue.start)<.001;
  return blend(contiguous?visemes[before.value]||rest:rest,(1-(time-cue.start)/ramp)*(contiguous?.5:1));
 }
 if(cue.end-time<ramp){
  const contiguous=after&&Math.abs(after.start-cue.end)<.001;
  return blend(contiguous?visemes[after.value]||rest:rest,(1-(cue.end-time)/ramp)*(contiguous?.5:1));
 }
 return current;
}
