// Only interpolate validated drawing data. A shot can be scrubbed in any order.
export const qualityModes=Object.freeze({live:1,draft:4,production:8,cinematic:16,ultra:24});
export function sampleCount(mode){
 if(mode==null)return 1;
 if(typeof mode!=='string'||!Object.hasOwn(qualityModes,mode))throw Error('Unknown motion quality');
 return qualityModes[mode];
}
const cyclic=new Set(['yaw','walk','twist','look','tilt','leftRoll','rightRoll']);
function blend(a,b,f,angle=false){
 if(typeof a==='number'&&typeof b==='number'){
  const d=b-a;
  return a+f*(angle?Math.atan2(Math.sin(d),Math.cos(d)):d);
 }
 if(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length)return a.map((v,i)=>blend(v,b[i],f));
 return a;
}
// Intern identical validated drawing rows across adjacent frames. A camera
// move should not allocate fresh vertex arrays for stationary scenery.
function equal(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
}
export function compactTrack(track){
 for(let i=1;i<track.length;i++){
  const a=track[i-1],b=track[i];
  let same=a.length===b.length;
  for(let j=0;j<b.length;j++){
   if(equal(a[j],b[j]))b[j]=a[j];
   else same=false;
  }
  if(same)track[i]=a;
 }
 return track;
}
function interpolate(row,other,f){
 if(row===other)return row;
 const op=row[0];
 if(op==='label'||op==='take'||op==='finish'||op==='world')return row;
 if(op==='actor'||op==='film'){
  const next=other[1];
  return [op,Object.fromEntries(Object.entries(row[1]).map(([k,v])=>[k,blend(v,next[k],f,cyclic.has(k))]))];
 }
 return row.map((v,k)=>blend(v,other[k],f,(op==='shape'&&k>=9&&k<=11)||(op==='begin'&&k>=4&&k<=6)||(op==='push'&&k===3)));
}
export function compatible(a,b){
 if(!b||a.length!==b.length)return false;
 return a.every((row,i)=>{
  const [op,key]=row,r=b[i];
  if(op!==r[0]||r.length!==row.length)return false;
  if(['chase','study','shape','take','weather','world'].includes(op)&&key!==r[1])return false;
  if(op==='camera'&&(Math.abs(row[7]-r[7])>10||Math.hypot(row[1]-r[1],row[2]-r[2],row[3]-r[3])>1))return false;
  if(op==='model'&&(key!==r[1]||row[2]!==r[2]||row[4].length!==r[4].length))return false;
  if(op==='actor'&&(key.castId!==r[1].castId||key.haircut!==r[1].haircut||key.shirt!==r[1].shirt))return false;
  if(['mesh','poly','lathe'].includes(op)&&key.length!==r[1].length)return false;
  return true;
 });
}
// Pairs have opposite offsets in time, image space and on the entrance pupil.
// Discontinuities hold the current pose instead of blending through a cut.
export function* samples(track,i,seconds,fps,mode,cuts=[]){
 const count=sampleCount(mode),center=track[i];
 if(count===1){yield {ops:center,time:seconds,x:0,y:0,u:0,v:0};return}
 const shutter=center.find(r=>r[0]==='film')?.[1].shutter??.5;
 const before=!cuts.includes(i)&&compatible(center,track[i-1]);
 const after=!cuts.includes(i+1)&&compatible(center,track[i+1]);
 for(let j=0;j<count/2;j++){
  const theta=(j+1)*2.39996323;
  const r=Math.sqrt((j+.5)*2/count);
  for(const sign of [-1,1]){
   const delta=(sign===1?after:before)?sign*(j+.5)*shutter/count:0;
   const ops=delta&&center!==track[i+sign]?center.map((row,k)=>interpolate(row,track[i+sign][k],Math.abs(delta))):center;
   yield {ops,time:seconds+delta/fps,x:sign*Math.cos(theta)*r,y:sign*Math.sin(theta)*r,
    u:sign*(((j+.5)*.754877666)%1-.5),v:sign*(((j+.5)*.569840296)%1-.5)};
  }
 }
}
export function drawTemporal2D(ctx,track,i,seconds,fps,mode,cuts,paint,buffer){
 const n=sampleCount(mode);
 if(n===1){paint(ctx,track[i]);return}
 const {width,height}=ctx.canvas;
 if(buffer.width!==width||buffer.height!==height){buffer.width=width;buffer.height=height}
 const tile=buffer.getContext('2d');
 ctx.save();
 try{
  let k=0,previous;
  for(const {ops} of samples(track,i,seconds,fps,mode,cuts)){
   if(previous!==ops){
    tile.clearRect(0,0,width,height);
    paint(tile,ops);previous=ops;
   }
   ctx.globalAlpha=1/(++k);
   ctx.drawImage(buffer,0,0);
  }
 }finally{ctx.restore()}
}
