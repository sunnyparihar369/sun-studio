import {explainerTools} from './explainer-tools.mjs';
import {cameraTools} from './camera-tools.mjs';
import {library} from './motion-library.mjs';
// Run only as a disposable child. Generated source is evaluated exclusively inside
// WebAssembly, with no host functions, filesystem, module loader or network.
import {getQuickJS} from 'quickjs-emscripten';
import {motionAudit} from './motion-audit.mjs';
import {motionTools,motionScan,costumes,dressCast} from './motion-tools.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readcheck} from '../src/explainer.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {continuity} from './continuity.mjs';
import {validateFrame,paintFrame} from '../src/motion.mjs';

import {validateSpace} from '../src/spatial.mjs';
const api=`
"use strict";

const ops=[],sin=Math.sin,cos=Math.cos,PI=Math.PI,
 watchPoint=(id,x,y,z=0,held=false)=>put('@point',id,x,y,z,held),
 shotCut=()=>put('@cut'),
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
// Only fixed, local math helpers are injected. No runtime imports or host callbacks.
const armMath=readFileSync(new URL('../src/cinema/arm-rig.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
const movementMath=readFileSync(new URL('../src/cinema/performance.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
const performanceAPI=`const {perform,expression,settle,profile}=(()=>{${movementMath}
return {perform,expression,settle,profile};})();`;
const armAPI=`
const studioLabel=(text,x,y,size=22,ink='#ffffff',bg='#132132')=>put('label',text,x,y,size,ink,bg);
const rig2D=(()=>{
${armMath}
 return {arm:poseArm,hand:handShape,point:gripPoint,issues:armIssues,check:checkArm};
})();`;
const timing=readFileSync(new URL('../src/doorless/motion.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
const api3d=`
const fx=(()=>{${timing}
 return {spring,stagger,springStagger,sceneWindow,smootherstep,noise2D,createRng,Easing,formatCompact};
})();
const film=options=>put('film',options),weather=(kind,density=.4,wind=0)=>put('weather',kind,density,wind),
 spotlight=(x,y,z,tx,ty,tz,color,power=35,angle=.42,mist=.35)=>put('beam',x,y,z,tx,ty,tz,color,power,angle,mist);
const world=name=>put('world',name),finish=name=>put('finish',name),
 lathe=(profile,color)=>put('lathe',profile,color),
 atmosphere=(color,density)=>put('atmosphere',color,density),
 label=(text,x,y,size=22,ink='#ffffff',bg='#132132')=>put('label',text,x,y,size,ink,bg),
 subject=(x,y,z,r=.12)=>put('subject',x,y,z,r);
const cineLens=(focus=0,iris=.6,separation=0,sweep=0,amber=0,lockup=0)=>put('cineLens',focus,iris,separation,sweep,amber,lockup),
 camera=(x,y,z,tx,ty,tz,fov=40)=>put('camera',x,y,z,tx,ty,tz,fov),
 sky=(color,ground='#d0bdd1',fill=1.7)=>put('sky',color,ground,fill),
 light=(x,y,z,color,power,kind='point')=>put('light',x,y,z,color,power,kind),
 model=(id,clip=0,time=seconds,weights=[])=>put('model',id,clip,time,weights),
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
  if(op==='begin'||op==='end'||op==='model')data.push([op,...args]);
  if(op==='shape')data.push([op,...args.slice(0,7),...args.slice(8,11)]);
  if(op==='mesh'||op==='lathe')data.push([op,args[0]]);
  if(op==='actor')data.push([op,Object.entries(args[0]).filter(([,v])=>typeof v==='number'||Array.isArray(v)).sort()]);
  if(op==='cineLens')data.push([op,...args.slice(0,3)]);
 }
 return JSON.stringify(data);
}
async function compile({code,background,identities=[],format,frames,fps,spatial=false,cues=[],speechMode,lighting,referenceLook,words=[],actionFrame,physical=false}){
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
 const track=[],scan=motionScan(),models=new Set();
 let cast=[];
 const book=new Map(),seenCast=new Set();
 for(const p of identities){
  validateSpace([['camera',0,0,1,0,0,0,40],['actor',p]]);
  dressCast([['actor',p]],book);
 }
 function actors(ops){
  if(spatial)for(const id of dressCast(ops,book)){
   seenCast.add(id);
   if(seenCast.size>32)throw Error('Use up to 32 recurring identities per shot.');
  }
  return ops;
 }
 const vm=Q.newContext();
 let deadline=Date.now()+500,render;
 vm.runtime.setMemoryLimit(16*1024*1024);
 vm.runtime.setMaxStackSize(384*1024);
 vm.runtime.setInterruptHandler(()=>Date.now()>deadline);
 const audit=motionAudit({spatial,width:W,height:H,fps});
 let markers=[];
 function evaluate(i,other=false){
  deadline=Date.now()+250;
  const frame=vm.newNumber(i);
  try{
   const value=vm.unwrapResult(vm.callFunction(render,vm.undefined,frame,other?vm.true:vm.false));
   try{
    const raw=vm.getString(value);
    markers=[];
    if(raw.length>500000||!raw.includes('"@'))return raw;
    const clean=[];
    for(const op of JSON.parse(raw)){
     if(op[0]==='@point'||op[0]==='@cut')markers.push([op[0].slice(1),...op.slice(1)]);
     else clean.push(op);
    }
    if(markers.length>32)throw Error('Track at most 32 points per frame.');
    return JSON.stringify(clean);
   }finally{value.dispose()}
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
 let hero,lightSum=0,colorSum=0,pixels=0;
 let prior,changed=0,size=0,priorGeometry,geometryChanges=0;
 try{
  const source='"use strict"; globalThis.Date=undefined; Math.random=undefined; (function(i,other){'+api+performanceAPI+(spatial?api3d:armAPI)+
   '\nconst W=other?'+H+':'+W+',H=other?'+W+':'+H+',t=i/'+(frames-1)+',seconds=i/'+fps+',duration='+frames+'/'+fps+';'+wordClock+motionTools+cameraTools+(spatial?library+explainerTools:'')+
   '\n(function(){\n'+code+'\n})();\n'+(lighting&&spatial?'if(!ops.some(row=>row[0]==="world"))ops.unshift(["world",'+JSON.stringify(lighting)+']);':'')+'return JSON.stringify(ops)})';
  render=vm.unwrapResult(vm.evalCode(source));
  for(let i=0;i<frames;i++){
  let commands;
  try{
   const result=evaluate(i);
   if(typeof result!=='string'||result.length>500000)throw Error('Drawing data too large');
   commands=(spatial?validateSpace:validateFrame)(JSON.parse(result));
   actors(commands);
   if(spatial)for(const row of commands)if(row[0]==='model'){
    models.add(row[1]);if(models.size>4)throw Error('Use up to four imported models per shot');
   }
   audit.add(i,commands,markers);
   if(!spatial&&commands.some(row=>row[0]==='label'))inspectLayout(commands,W,H);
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
     const alternate=validateSpace(actors(JSON.parse(alt)));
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
   if(JSON.stringify(actors(JSON.parse(evaluate(i))),(_,v)=>typeof v==='number'?Math.round(v*10000)/10000:v)!==track[i])throw Error('Use frame time only. Shared state changed an earlier frame.');
  }
 }finally{render?.dispose();vm.dispose()}
 const analysis=scan.report(frames,fps,actionFrame);
 analysis.audit=audit.result();
 const broken=analysis.audit.issues.find(i=>i.blocking);
 if(broken)throw Error('Frame '+broken.frame+' · '+broken.key+' · '+broken.detail);
 if(planned&&spatial){
  analysis.geometryChanges=geometryChanges;
  if(physical&&!geometryChanges&&!(speakers&&cues.length))throw Error('The planned physical action has no changing geometry or pose. Animate the subject through the event at frame '+actionFrame+' instead of moving only the camera, labels or lights.');
 }
 if(checkBoth||checks.labels)analysis.readcheck=checks;
 const sampleFrames=analysis.samples.map(i=>[JSON.parse(track[i]),i/fps]);
 // A short continuous review window catches problems between stills.
 const focus=analysis.audit.issues[0]?.frame??actionFrame??analysis.largestChange;
 const steps=planned?Math.min(frames,Math.round(fps*.8)):0;
 const first=Math.max(0,Math.min(frames-steps,focus-Math.floor(steps/2)));
 const loop=Array.from({length:steps},(_,j)=>[JSON.parse(track[first+j]),(first+j)/fps]);
 // Render the event and result at full logical resolution. Keep the regular
 // grid separate for the timeline and the three-frame crop in the editor.
 const details=planned?[analysis.samples.indexOf(actionFrame),sampleFrames.length-1]:[];
 const board=planned?createCanvas(w*4,h*5):null;
 const proof=board?.getContext('2d');
 if(planned)analysis.detailFrames=details.map(i=>analysis.samples[i]);
 const images=spatial?await (await import('./space-review.mjs')).reviewSpace(w,h,[...sampleFrames,...loop],background,cues,details):null;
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
   if(referenceLook){
    for(let j=0;j<stats.data.length;j+=68){
     const r=stats.data[j],g=stats.data[j+1],b=stats.data[j+2];
     lightSum+=(r+g+b)/3;colorSum+=Math.max(r,g,b)-Math.min(r,g,b);pixels++;
    }
   }
   if(stats.change>.005)changed++;
   prior=stats.data;
   if(planned?analysis.samples[sample]===actionFrame:sample===6)hero=tile.toBuffer('image/png');
   strip.drawImage(tile,sample%4*w,Math.floor(sample/4)*h);
 }
 if(pixels)analysis.look={source:referenceLook,render:{light:Math.round(lightSum/pixels),color:Math.round(colorSum/pixels)}};
 if(changed<2)throw Error('Preview is static. Animate the subject visibly through the shot.');
 const bytes=gzipSync('['+track.join(',')+']',{level:3});
 const hash=createHash('sha256').update(bytes).update('cinema-v2'+JSON.stringify(analysis.audit.cutFrames)).update(format+background+(spatial?'space-v1'+JSON.stringify(cues):'')+(planned?'event-v2:'+actionFrame+':'+fps:'')).digest('hex');
 mkdirSync('public/motion',{recursive:true});
 writeFileSync('public/motion/'+hash+'.json.gz',bytes);
 writeFileSync('public/motion/'+hash+'.png',sheet.toBuffer('image/png'));
 if(board){
  proof.drawImage(sheet,0,0);
  writeFileSync('public/motion/'+hash+'-review.png',board.toBuffer('image/png'));
 }
 writeFileSync('public/motion/'+hash+'-hero.png',hero);
 if(steps){
  const framesOut=[],pixels=continuity(w,h,analysis.audit.cutFrames);
  let prev,maxChange=0,changeFrame=first,holds=0;
  for(let j=0;j<steps;j++){
   ctx.clearRect(0,0,w,h);
   if(images)ctx.drawImage(images[sampleFrames.length+j],0,0);
   else paintFrame(ctx,loop[j][0],W,H,background,{},createCanvas);
   const data=ctx.getImageData(0,0,w,h).data;
   pixels.push(data,first+j);
   if(prev){
    let d=0;
    for(let k=0;k<data.length;k+=16)d+=Math.abs(data[k]-prev[k])+Math.abs(data[k+1]-prev[k+1])+Math.abs(data[k+2]-prev[k+2]);
    if(d===0)holds++;
    if(d>maxChange){maxChange=d;changeFrame=first+j}
   }
   prev=data;
   framesOut.push(tile.toBuffer('image/png'));
  }
  const file='public/motion/'+hash+'-loop.mp4';
  const video=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0',
    '-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',file],
   {input:Buffer.concat(framesOut),timeout:15000,windowsHide:true});
  analysis.window={glitches:pixels.issues,first,last:first+steps-1,changeFrame,holds,video:video.status===0};
 }
 return {hash,frames,changed,analysis,...models.size?{models:[...models]}:{},...spatial?{spatial,speakers,cast,identities:[...seenCast].map(id=>book.get(id))}:{}};
}
try{
 let input='';
 process.stdin.setEncoding('utf8');
 for await(const data of process.stdin)input+=data;
 console.log(JSON.stringify(await compile(JSON.parse(input))));
}catch(err){console.error(String(err.message).slice(0,350));process.exitCode=1}
