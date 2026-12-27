import {explainerTools} from './explainer-tools.mjs';
import {cameraTools} from './camera-tools.mjs';
import {library} from './motion-library.mjs';
// Run only as a disposable child. Generated source is evaluated exclusively inside
// WebAssembly, with no host functions, filesystem, module loader or network.
import {getQuickJS} from 'quickjs-emscripten';
import {motionTools,motionScan,costumes} from './motion-tools.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readcheck} from '../src/explainer.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {validateFrame,paintFrame} from '../src/motion.mjs';

import {validateSpace} from '../src/spatial.mjs';
const api=`
"use strict";

const ops=[],sin=Math.sin,cos=Math.cos,PI=Math.PI,
 clamp=x=>Math.min(1,Math.max(0,x)),mix=(a,b,x)=>a+(b-a)*x,
 ease=x=>(x=clamp(x),x*x*(3-2*x)),
 rand=n=>{const x=sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)},
 put=(...a)=>{if(ops.length>=3200)throw Error('Too many shapes');ops.push(a)},
 lightStudy=(name,phase=t,warm=0)=>put('study',name,phase,warm),
 nineLives=(chapter,phase=t)=>put('chase',chapter,phase),
 rect=(x,y,w,h,color,r=0)=>put('rect',x,y,w,h,r,color),
 oval=(x,y,rx,ry,color)=>put('oval',x,y,rx,ry,color),
 circle=(x,y,r,color)=>oval(x,y,r,r,color),
 line=(...a)=>put('line',...a),curve=(...a)=>put('curve',...a),
 poly=(points,color)=>put('poly',points,color),
 gradient=(...a)=>put('gradient',...a),
 push=(x=0,y=0,angle=0,sx=1,sy=sx,alpha=1)=>put('push',x,y,angle,sx,sy,alpha),
 pop=()=>put('pop'),
 iso=(x,y,w,d,h,top,left,right)=>{
  poly([x-w,y-w*.5,x,y,x,y-h,x-w,y-w*.5-h],left);
  poly([x,y,x+d,y-d*.5,x+d,y-d*.5-h,x,y-h],right);
  poly([x-w,y-w*.5-h,x,y-h,x+d,y-d*.5-h,x+d-w,y-(w+d)*.5-h],top)
 };
`;
// Only this fixed, local module is injected. No runtime import or host callbacks.
const timing=readFileSync(new URL('../src/doorless/motion.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
const api3d=`
const fx=(()=>{${timing}
 return {spring,stagger,springStagger,sceneWindow,smootherstep,noise2D,createRng,Easing,formatCompact};
})();
const world=name=>put('world',name),finish=name=>put('finish',name),
 lathe=(profile,color)=>put('lathe',profile,color),
 atmosphere=(color,density)=>put('atmosphere',color,density),
 label=(text,x,y,size=22,ink='#ffffff',bg='#132132')=>put('label',text,x,y,size,ink,bg),
 subject=(x,y,z,r=.12)=>put('subject',x,y,z,r);
const cineLens=(focus=0,iris=.6,separation=0,sweep=0,amber=0,lockup=0)=>put('cineLens',focus,iris,separation,sweep,amber,lockup),
 camera=(x,y,z,tx,ty,tz,fov=40)=>put('camera',x,y,z,tx,ty,tz,fov),
 sky=(color,ground='#d0bdd1',fill=1.7)=>put('sky',color,ground,fill),
 light=(x,y,z,color,power,kind='point')=>put('light',x,y,z,color,power,kind),
 actor=p=>put('actor',p),
 begin=(x=0,y=0,z=0,rx=0,ry=0,rz=0,scale=1)=>put('begin',x,y,z,rx,ry,rz,scale),
 end=()=>put('end'),
 shape=(kind,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,glow=0)=>put('shape',kind,x,y,z,w,h,d,color,rx,ry,rz,glow),
 mesh=(points,color)=>put('mesh',points,color);
`;
function inspect(ctx,prior){
 const data=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
 let change=0,contrast=0;
 for(let k=0;k<data.length;k+=4){
  const delta=(b,n)=>Math.abs(data[k]-b[n])+Math.abs(data[k+1]-b[n+1])+Math.abs(data[k+2]-b[n+2]);
  if(delta(data,0)>36)contrast++;
  if(prior&&delta(prior,k)>30)change++;
 }
 if(contrast<.001*data.length)throw Error('Preview appears blank or has very low contrast');
 return {data,change:4*change/data.length};
}
// Compare transforms and geometry separately from colors, callouts, camera,
// background and lighting. This detects a purely static set, not artistic merit.
function geometryKey(ops){
 const data=[];
 for(const [op,...args] of ops){
  if(op==='begin'||op==='end')data.push([op,...args]);
  if(op==='shape')data.push([op,...args.slice(0,7),...args.slice(8,11)]);
  if(op==='mesh'||op==='lathe')data.push([op,args[0]]);
  if(op==='actor')data.push([op,Object.entries(args[0]).filter(([,v])=>typeof v==='number'||Array.isArray(v)).sort()]);
  if(op==='cineLens')data.push([op,...args.slice(0,3)]);
 }
 return JSON.stringify(data);
}
async function compile({code,background,format,frames,fps,spatial=false,cues=[],speechMode,lighting,words=[],actionFrame,physical=false}){
 if(typeof code!=='string'||!code.trim()||code.length>24000||!/^#[0-9a-f]{6}$/i.test(background)||
 !Number.isInteger(frames)||frames<15||frames>36000||![30,60].includes(fps)||!['9x16','16x9'].includes(format))throw Error('Invalid animation input or code over 24000 characters');
 if(!Array.isArray(words)||words.length>12000||words.some(v=>!Number.isFinite(v)||v<0))throw Error('Invalid word times');
 if(actionFrame!==undefined&&(!Number.isInteger(actionFrame)||actionFrame<1||actionFrame>=frames-1))throw Error('Invalid action frame');
 const planned=actionFrame!==undefined;
 const wordClock='const frameCount='+frames+',wordStarts='+JSON.stringify(words)+',wordTime=(index,fallback)=>wordStarts[index]??fallback,moment='+(planned?actionFrame/(frames-1):.5)+';';
 const Q=await getQuickJS();
 const [W,H]=format==='9x16'?[540,960]:[960,540];
 const w=W/(planned?2:3),h=H/(planned?2:3);
 const tile=createCanvas(w,h),ctx=tile.getContext('2d'),sheet=createCanvas(w*4,h*3),strip=sheet.getContext('2d');
 const track=[],scan=motionScan();
 let cast=[];
 const vm=Q.newContext();
 let deadline=Date.now()+500,render;
 vm.runtime.setMemoryLimit(16*1024*1024);
 vm.runtime.setMaxStackSize(384*1024);
 vm.runtime.setInterruptHandler(()=>Date.now()>deadline);
 function evaluate(i,other=false){
  deadline=Date.now()+250;
  const frame=vm.newNumber(i);
  try{
   const value=vm.unwrapResult(vm.callFunction(render,vm.undefined,frame,other?vm.true:vm.false));
   try{return vm.getString(value)}finally{value.dispose()}
  }finally{frame.dispose()}
 }
 // Check the opposite layout from frame zero, including shots with delayed callouts.
 let speakers=false,checkBoth=spatial&&(!!lighting||/\b(?:label|subject|world)\b/.test(code)),worldName;
 const checks={frames:0,labels:0,subjects:0,alternate:0};
 function inspectLayout(commands,width,height){
  const name=commands.find(row=>row[0]==='world')?.[1];
  if(name!==worldName)throw Error('Keep the same lighting world for the full shot.');
  const {labels,subjects}=readcheck(commands,width,height);
  checks.frames++;checks.labels=Math.max(checks.labels,labels);checks.subjects=Math.max(checks.subjects,subjects);
 }
 let hero;
 let prior,changed=0,size=0,priorGeometry,geometryChanges=0;
 try{
  const source='"use strict"; globalThis.Date=undefined; Math.random=undefined; (function(i,other){'+api+(spatial?api3d:'')+
   '\nconst W=other?'+H+':'+W+',H=other?'+W+':'+H+',t=i/'+(frames-1)+',seconds=i/'+fps+',duration='+frames+'/'+fps+';'+wordClock+motionTools+cameraTools+(spatial?library+explainerTools:'')+
   '\n(function(){\n'+code+'\n})();\n'+(lighting&&spatial?'if(!ops.some(row=>row[0]==="world"))ops.unshift(["world",'+JSON.stringify(lighting)+']);':'')+'return JSON.stringify(ops)})';
  render=vm.unwrapResult(vm.evalCode(source));
  for(let i=0;i<frames;i++){
  let commands;
  try{
   const result=evaluate(i);
   if(typeof result!=='string'||result.length>500000)throw Error('Drawing data too large');
   commands=(spatial?validateSpace:validateFrame)(JSON.parse(result));
   if(!spatial&&commands.some(row=>row[0]==='take'))throw Error('Image-backed takes are disabled. Draw the action with code.');
   if(spatial){
    if(!i)worldName=commands.find(row=>row[0]==='world')?.[1];
    if(worldName||commands.some(row=>row[0]==='subject'||row[0]==='label'))checkBoth=true;
    const look=costumes(commands);
    if(look.length>cast.length)cast=look;
    const talking=commands.some(op=>op[0]==='actor'&&op[1].speak);
    if(speechMode==='host'&&!talking)throw Error('A visible actor with speak:true is required throughout the shot');
    if(speechMode==='off'&&talking)throw Error('Remove speak:true for off-screen narration');
    if(talking)speakers=true;
   }
  }catch(err){throw Error('Frame '+i+': '+String(err?.message||err).slice(0,260))}
  const data=JSON.stringify(commands,(_,v)=>typeof v==='number'?Math.round(v*10000)/10000:v);
  if(spatial){
   const checked=validateSpace(JSON.parse(data));
   if(planned){
    const geometry=geometryKey(checked);
    if(i&&geometry!==priorGeometry)geometryChanges++;
    priorGeometry=geometry;
   }
   try{
    inspectLayout(checked,W,H);
    if(checkBoth){
     const alt=evaluate(i,true);
     if(typeof alt!=='string'||alt.length>500000)throw Error('Alternate frame too large.');
     const alternate=validateSpace(JSON.parse(alt));
     const alternateWorld=alternate.find(row=>row[0]==='world')?.[1];
     if(alternateWorld!==worldName)throw Error('Keep the same lighting world for both aspects.');
     readcheck(alternate,H,W);checks.alternate++;
    }
   }catch(err){throw Error('Layout at frame '+i+': '+err.message)}
  }
  if((size+=data.length)>40000000)throw Error('Too many shapes across the shot. Simplify repeated details.');
  scan.add(i,commands,track.at(-1)===data);
  track.push(data);
  }
  // Reject persistent state that would change a shot when seeking.
  for(const i of [0,Math.floor(frames/2),frames-1]){
   if(JSON.stringify(JSON.parse(evaluate(i)),(_,v)=>typeof v==='number'?Math.round(v*10000)/10000:v)!==track[i])throw Error('Use frame time only. Shared state changed an earlier frame.');
  }
 }finally{render?.dispose();vm.dispose()}
 const analysis=scan.report(frames,fps,actionFrame);
 if(planned&&spatial){
  analysis.geometryChanges=geometryChanges;
  if(physical&&!geometryChanges&&!(speakers&&cues.length))throw Error('The planned physical action has no changing geometry or pose. Animate the subject through the event at frame '+actionFrame+' instead of moving only the camera, labels or lights.');
 }
 if(checkBoth)analysis.readcheck=checks;
 const sampleFrames=analysis.samples.map(i=>[JSON.parse(track[i]),i/fps]);
 // Render the event and result at full logical resolution. Keep the regular
 // grid separate for the timeline and the three-frame crop in the editor.
 const details=planned?[analysis.samples.indexOf(actionFrame),sampleFrames.length-1]:[];
 const board=planned?createCanvas(w*4,h*5):null;
 const proof=board?.getContext('2d');
 if(planned)analysis.detailFrames=details.map(i=>analysis.samples[i]);
 const images=spatial?await (await import('./space-review.mjs')).reviewSpace(w,h,sampleFrames,background,cues,details):null;
 for(const [sample,[commands]] of sampleFrames.entries()){
   const detail=details.indexOf(sample);
   if(detail>=0){
    const source=images?images[sample]:createCanvas(W,H);
    if(!images)paintFrame(source.getContext('2d'),commands,W,H,background,{},createCanvas);
    proof.drawImage(source,detail*W,h*3);
    ctx.drawImage(source,0,0,w,h);
   }else if(images)ctx.drawImage(images[sample],0,0);
   else paintFrame(ctx,commands,W,H,background,{},createCanvas);
   const stats=inspect(ctx,prior);
   if(stats.change>.005)changed++;
   prior=stats.data;
   if(planned?analysis.samples[sample]===actionFrame:sample===6)hero=tile.toBuffer('image/png');
   strip.drawImage(tile,sample%4*w,Math.floor(sample/4)*h);
 }
 if(changed<2)throw Error('Preview is static. Animate the subject visibly through the shot.');
 const bytes=gzipSync('['+track.join(',')+']',{level:3});
 const hash=createHash('sha256').update(bytes).update(format+background+(spatial?'space-v1'+JSON.stringify(cues):'')+(planned?'event-v2:'+actionFrame+':'+fps:'')).digest('hex');
 mkdirSync('public/motion',{recursive:true});
 writeFileSync('public/motion/'+hash+'.json.gz',bytes);
 writeFileSync('public/motion/'+hash+'.png',sheet.toBuffer('image/png'));
 if(board){
  proof.drawImage(sheet,0,0);
  writeFileSync('public/motion/'+hash+'-review.png',board.toBuffer('image/png'));
 }
 writeFileSync('public/motion/'+hash+'-hero.png',hero);
 return {hash,frames,changed,analysis,...spatial?{spatial,speakers,cast}:{}};
}
try{
 let input='';
 process.stdin.setEncoding('utf8');
 for await(const data of process.stdin)input+=data;
 console.log(JSON.stringify(await compile(JSON.parse(input))));
}catch(err){console.error(String(err.message).slice(0,350));process.exitCode=1}
