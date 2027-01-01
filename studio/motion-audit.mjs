import {checkPoses} from './pose-audit.mjs';
// Track persistent anchors, not pixels. Declared edits break the velocity history.
// Anonymous 2D shapes get advisory jump checks only when the draw order is stable.
export function motionAudit({spatial, width, height, fps}){
 const issues=[],cutFrames=[],counts=new Map();
 let last=new Map(),frames=0,contacts=0,cuts=0,observations=0;
 const report=(frame,kind,key,detail,blocking=false)=>{
  const id=kind+'/'+key+(blocking?'/strict':''),seen=counts.get(id)||0;
  counts.set(id,seen+1);
  if(seen||issues.length>=12&&!blocking)return;
  if(blocking)issues.unshift({frame,kind,key,detail,blocking});
  else issues.push({frame,kind,key,detail,blocking});
  issues.length=Math.min(issues.length,12);
 };
 function add(frame,commands,markers=[]){
  frames++;
  const current=new Map(),cut=markers.some(a=>a[0]==='cut');
  if(cut){last.clear();cutFrames.push(frame);cuts++}
  function point(key,pt,held=false,unit=spatial?1:Math.min(width,height),strict=false){
   if(!pt.every(Number.isFinite))throw Error('Non-finite position at frame '+frame);
   observations++;
   if(held)contacts++;
   const prev=last.get(key),anchor=held?(prev?.anchor||pt):null;
   const delta=prev?pt.map((x,j)=>x-prev.pt[j]):null;
   const distance=delta?Math.hypot(...delta)/unit:0;
   if(anchor&&Math.hypot(...pt.map((v,i)=>v-anchor[i]))/unit>(spatial?.023:.005)){
    report(frame,'contact',key,'Planted point slid. Keep it fixed in world space until release.',strict);
   }
   if(distance>(spatial?1.25:.46)*30/fps){
    report(frame,'jump',key,'Large single-frame displacement. Check the path or declare the cut.');
   }
   if(prev?.delta&&prev.distance>(spatial?.08:.045)&&distance>(spatial?.08:.045)&&
    Math.hypot(...delta.map((n,i)=>n+prev.delta[i]))/unit<.012)
    report(frame-1,'snap',key,'Position jumps out and immediately back. Inspect this frame.');
   current.set(key,{pt,anchor,delta,distance});
  }
  for(const [type,key,x,y,z,held] of markers){
   if(type==='cut')continue;
   if(type!=='point'||typeof key!=='string'||!/^[-.\w ]{1,36}$/.test(key)||typeof held!=='boolean'||current.has('track '+key))throw Error('Give each tracked point a unique short name and boolean contact state.');
   point('track '+key,[x,y,z],held,undefined,true);
  }
  if(spatial)checkPoses(commands,frame/fps,point,(...args)=>report(frame,...args));
  let subjects=0,depth=0;
  for(const [index,[op,...a]] of commands.entries()){
   if(op==='push'||op==='begin')depth++;
   if(op==='pop'||op==='end')depth--;
   if(depth)continue;
   if(op==='camera'){
    point('Camera',a.slice(0,3));
    if(Math.hypot(a[0]-a[3],a[1]-a[4],a[2]-a[5])<1e-5)report(frame,'camera','Lens','Camera and target coincide. Move one of them.',true);
   }else if(op==='subject')point('Subject '+(++subjects),a.slice(0,3));
   else if(!spatial&&index<40&&['circle','oval','rect'].includes(op))
    point(op+' '+index,[a[0],a[1]]);
  }
  last=current;
 }
 return {add,result:()=>({frames,cuts,cutFrames,contacts,observations,issues})};
}
