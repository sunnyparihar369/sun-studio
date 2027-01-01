// Pure helpers are compiled with the shot inside QuickJS. No host callbacks.
export const motionTools=`
const beat=(from,to,time=t)=>ease((time-from)/(to-from)),
 keys=(list,time=t)=>{
   if(!list.length)throw Error('Empty pose curve');
   let [a,x]=list[0];
   if(time<=a)return x;
   for(let i=1;i<list.length;i++){
    const [b,y]=list[i];
    if(!(b>a))throw Error('Key times must increase');
    if(time<=b)return mix(x,y,beat(a,b,time));
    a=b;x=y;
   }
   return x;
 },
 wheel=(distance,radius)=>distance/radius,
 arc=(start,end,height,time=t)=>[mix(start[0],end[0],time),mix(start[1],end[1],time)+4*height*time*(1-time),mix(start[2],end[2],time)],
 plant=(point,pose)=>{
   const dx=point[0]-(pose.x||0),dz=point[2]-(pose.z||0),a=pose.yaw||0,k=pose.scale||1;
   return [(cos(a)*dx-sin(a)*dz)/k,(point[1]-(pose.y||0))/k,(sin(a)*dx+cos(a)*dz)/k];
 };
`;
export const direction=`
For recurring subjects call watchPoint("name",x,y,z=0,held=false) each frame with the actual focal position (logical pixels for 2D, world units for 3D). Track support feet separately. Set held=true only during stationary ground contact using world coordinates. Call shotCut() on the first frame of each intentional hard cut inside the shot. Annotations are removed before playback.
Use anticipation, contact and follow-through. Plan the shot around the main action and keep it visible across aspect ratios. Preserve scale, screen direction, silhouettes and support contacts. Use these deterministic helpers: beat(start,end,time=t) smooth 0 to 1, keys([[time,value],...],time=t) smoothly interpolated scalar, wheel(travelDistance,radius) rotation in radians, arc([x,y,z],[x,y,z],height,time=t) ballistic path with y up. In 3D set actor.leftFoot or rightFoot to plant([worldX,.097,worldZ],actorPose) during planted steps. Keep the ankle reachable. Tie the camera and rotating wheels to one travel path. All artwork must be drawn with the provided geometry or vector commands. No image sheets or take calls.`;

// Find motion changes between samples as well as long holds. Scores use the
// frame commands only to choose review times, never to grade taste.
export function motionScan(){
 let last,hold=0,longest=0,longestEnd=0,peak=0,impact=0;
 function add(frame,ops,same){
  hold=same?hold+1:0;
  if(hold>longest){longest=hold;longestEnd=frame}
  if(last&&!same){
   let delta=Math.abs(ops.length-last.length),count=1;
   for(let j=0;j<ops.length;j++){
    const cur=ops[j],prev=last[j];
    if(!prev||cur[0]!==prev[0]){delta++;continue}
    const a=cur[0]==='actor'?cur[1]:cur,b=cur[0]==='actor'?prev[1]:prev;
    for(const k in a){
     if(typeof a[k]==='number'&&typeof b[k]==='number'){
      delta+=Math.min(1,Math.abs(a[k]-b[k])/(1+Math.abs(b[k])*.05));count++;
     }else if(typeof a[k]==='string'&&a[k]!==b[k])delta++;
    }
   }
   if(delta/count>peak){peak=delta/count;impact=frame}
  }
  last=ops;
 }
 function report(frames,fps,actionFrame){
  const midpoint=impact||Math.floor(frames/2),step=Math.max(1,Math.round(fps*.067));
  const planned=Number.isInteger(actionFrame);
  const chosen=new Set(planned?[0,frames-1]:Array.from({length:8},(_,i)=>Math.round(i*(frames-1)/7)));
  if(planned){
   // Protect the contact and both sides of it even when an unrelated cut
   // creates a much larger command delta elsewhere in the shot.
   for(const offset of [0,-1,1,-step,step,-step*3,step*3]){
    const frame=actionFrame+offset;
    if(frame>=0&&frame<frames)chosen.add(frame);
   }
   for(const t of [.25,.75])chosen.add(Math.round((frames-1)*t));
  }
  chosen.add(midpoint);
  if(!planned)for(const offset of [-step,step,-1,1])if(chosen.size<12&&midpoint+offset>=0&&midpoint+offset<frames)chosen.add(midpoint+offset);
  while(chosen.size<12){
   const sorted=[...chosen].sort((a,b)=>a-b);
   let gap=0,next;
   for(let i=1;i<sorted.length;i++)if(sorted[i]-sorted[i-1]>gap){
    gap=sorted[i]-sorted[i-1];next=sorted[i]-Math.floor(gap/2);
   }
   chosen.add(next);
  }
  return {samples:[...chosen].sort((a,b)=>a-b),...(planned?{actionFrame}:{}),largestChange:impact,longestHoldFrames:longest,holdEndsAt:longestEnd};
 }
 return {add,report};
}

export function continuity(e,index,providedDesign){
 const memory={};
 if(e.artDirection&&e.artDirection!==providedDesign)memory.design=e.artDirection.slice(0,1400);
 for(const shot of e.scenes.slice(0,index)){
  const m=shot.motionCode?.cast;
  if(m?.length){
   if(memory.cast&&JSON.stringify(memory.cast)!==JSON.stringify(m))memory.firstCast??=memory.cast;
   memory.cast=m;
  }
  if(shot.motionCode?.plan&&!memory.opening)memory.opening={subject:shot.motionCode.plan.subject,light:shot.motionCode.plan.light,detail:shot.motionCode.plan.detail};
  if(shot.art)memory.palette=[shot.art.background,shot.art.ink,shot.art.accent];
  if(shot.film?.set)memory.set=shot.film.set.slice(0,250);
  if(shot.motionCode?.plan)memory.lastShot={subject:shot.motionCode.plan.subject,continuity:shot.motionCode.plan.continuity,camera:shot.motionCode.plan.camera};
 }
 return memory;
}
// A named actor owns one approved appearance. Keep gestures, position and
// expression free to change. Deliberate costume changes use a new cast ID.
const appearance={shirt:'#149d92',pants:'#29365b',trim:'#ffd36a',skin:'#bc704a',hair:'#282036',haircut:'short',shoes:'#492e38',glasses:false,scale:1};
export function castBook(shots){
 const ids=new Map();
 for(const scene of shots){
  for(const look of scene.motionCode?.identities||[]){
   if(look.castId&&!ids.has(look.castId))ids.set(look.castId,look);
  }
 }
 return [...ids.values()];
}
export function dressCast(commands,book){
 const seen=new Set();
 for(const [op,p] of commands){
  if(op!=='actor'||!p.castId)continue;
  if(seen.has(p.castId))throw Error('Give each actor a different castId');
  seen.add(p.castId);
  const saved=book.get(p.castId);
  if(!saved){
   const fresh={castId:p.castId};
   for(const [field,value] of Object.entries(appearance))fresh[field]=p[field]??value;
   book.set(p.castId,fresh);
  }
  for(const field of Object.keys(appearance))p[field]=book.get(p.castId)[field];
 }
 return seen;
}
export function costumes(ops){
 return ops.filter(row=>row[0]==='actor').map(([,p])=>Object.fromEntries(
  ['castId','shirt','pants','trim','skin','hair','haircut','shoes','glasses','scale'].filter(k=>p[k]!=null).map(k=>[k,p[k]])));
}
