import {createPlayer} from './stage.mjs';
import {drawLabels} from './explainer.mjs';
import {canvasPlayer,prepare,held} from './direct-frames.mjs';
const canvas=(w,h)=>{
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
};
const bytes=data=>Uint8Array.from(atob(data),c=>c.charCodeAt(0));
let player,gl,overlay,flat,track,shot,fps,width,height,last,previous=-1,modelKey;

export async function load(input){
 const start=performance.now();
 ({width,height,shot,fps}=input);
 const compressed=new Blob([bytes(input.track)]).stream().pipeThrough(new DecompressionStream('gzip'));
 const data=await new Response(compressed).json();
 track=prepare(data,shot);last=undefined;previous=-1;
 if(shot.motionCode.spatial){
  const key=JSON.stringify(Object.keys(input.assets));
  if(player&&key!==modelKey){player.dispose();player=null;gl=null}
  gl??=canvas(width,height);player??=createPlayer(gl);modelKey=key;
  await player.loadModels(track,id=>bytes(input.assets[id]).buffer);
  overlay=canvas(width,height);
 }else flat=canvasPlayer(canvas,width,height);
 return performance.now()-start;
}
export function frame(i){
 const start=performance.now(),m=shot.motionCode;
 let out;
 if(m.spatial){
  player.paint(track,i,i/fps,fps,m.renderMode,m.analysis.audit.cutFrames,shot.lipSync?.cues||[],shot.art.background,width,height);
  out=gl;
  if(track[i].some(row=>row[0]==='label'||(row[0]==='cineLens'&&row[6]))){
   const ctx=overlay.getContext('2d');ctx.drawImage(gl,0,0);
   drawLabels(ctx,track[i],width,height);out=overlay;
  }
 }else if(previous===i-1&&last&&held(track,i,m.renderMode)){
  previous=i;return {jpeg:last,held:true,draw:0,capture:0};
 }else out=flat.paint(track,shot,i,fps);
 const painted=performance.now();
 last=out.toDataURL('image/jpeg',.95).split(',')[1];previous=i;
 return {jpeg:last,draw:painted-start,capture:performance.now()-painted};
}
export function unload(){
 track=shot=last=flat=overlay=null;
 if(modelKey!=='[]'&&player){player.dispose();gl=player=null}
}
