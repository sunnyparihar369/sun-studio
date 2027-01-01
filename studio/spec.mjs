import {sampleCount} from '../src/cinema/sampling.mjs';
import {directions} from './explainer-directions.mjs';
export const maxShots=300;
export function defaults(kind){
 return kind==='short'?{kind,format:'9x16',duration:45}:{kind:'long',format:'16x9',duration:120};
}
export function specification(input){
 const kind=input.kind??(input.format==='9x16'?'short':'long');
 const {fps=30,quality=1080,duration=defaults(kind).duration}=input;
 if(!['short','long'].includes(kind)||!['16x9','9x16'].includes(input.format))throw Error('Choose video type and aspect ratio.');
 if(![30,60].includes(fps)||![480,720,1080,2160].includes(quality))throw Error('Choose 30 or 60 fps and a supported resolution.');
 if(!Number.isInteger(duration)||duration<5||duration>(kind==='short'?180:1800))throw Error(kind==='short'?'Choose 5–180 seconds.':'Choose 5 seconds to 30 minutes.');
 if(input.animation!=null&&!['creative','preset','spatial'].includes(input.animation))throw Error('Choose an animation mode.');
 if(input.animation==='spatial'&&input.speechMode!==undefined&&!['host','auto','off'].includes(input.speechMode))throw Error('Select how narration is performed.');
 const explainer=input.animation==='spatial'?input.explainer||'':'';
 if(typeof explainer!=='string'||explainer&&!Object.hasOwn(directions,explainer))throw Error('Choose a supported explainer direction.');
 if(input.renderMode!==undefined){
  if(typeof input.renderMode!=='string')throw Error('Select motion quality');
  sampleCount(input.renderMode);
 }
 if(input.refinement!==undefined&&typeof input.refinement!=='boolean')throw Error('Invalid refinement setting');
 return {kind,duration,fps,quality,...(input.renderMode?{renderMode:input.renderMode}:{}),...(input.refinement?{refinement:true}:{}),...(explainer?{explainer}:{}),...(input.animation==='spatial'?{speechMode:input.speechMode||'auto'}:{}),format:input.format,...(input.animation?{animation:input.animation}:{})};
}
export function referenceTiming(r,mode,spec){
 if(!r||mode==='look')return;
 const {median,rhythm}=r;
 if(mode==='cuts'){
  const sum=rhythm.reduce((a,b)=>a+b,0);
  if(r.shots!==rhythm.length||rhythm.length<2||rhythm.length>(spec.kind==='short'?48:80)||
     rhythm.some(t=>spec.duration*t/sum<.5)||spec.duration<rhythm.length*1.6)
    throw Error('Match cuts needs 2–48 shots for Shorts or 2–80 for long videos, at least 1.6 seconds per shot on average and half a second for the shortest. Try a longer duration or adaptive pacing.');
  return {median,rhythm,match:true};
 }
 return {median,rhythm};
}
export function shotCount({kind,duration,referencePace}){
 if(referencePace?.match)return referencePace.rhythm.length;
 const baseline=kind==='short'?3.75:6;
 const pace=referencePace?Math.min(10,Math.max(baseline*.8,referencePace.median)):baseline;
 return Math.max(2,Math.min(maxShots,Math.round(duration/pace)));
}
export function batches(count,size){
 const result=[];
 for(let i=0;i<count;i+=size)result.push({offset:i,count:Math.min(size,count-i)});
 return result;
}
export function timeScript(e){
 const weights=e.scenes.map(s=>Math.max(4,(s.speechText||s.narration).trim().split(/\s+/).length));
 const timing=e.referencePace;
 if(timing?.match&&weights.length===timing.rhythm.length){
  const total=timing.rhythm.reduce((a,b)=>a+b,0);
  let cursor=0,frame=0;
  for(const [i,scene] of e.scenes.entries()){
   cursor+=timing.rhythm[i];
   const stop=Math.round(e.duration*e.fps*cursor/total);
   scene.durationSec=(stop-frame)/e.fps;
   frame=stop;
  }
  return;
 }
 if(timing?.rhythm?.length){
  const mean=weights.reduce((a,b)=>a+b)/weights.length;
  for(let i=0;i<weights.length;i++){
   const t=timing.rhythm[Math.floor(i*timing.rhythm.length/weights.length)];
   weights[i]=weights[i]*.55+mean*.45*Math.min(2,Math.max(.4,t/timing.median));
  }
 }
 const sum=weights.reduce((a,b)=>a+b);
 let taken=0,frames=0;
 const available=e.duration*e.fps-weights.length*e.fps;
 e.scenes.forEach((s,i)=>{
  taken+=weights[i];
  const next=Math.round(available*taken/sum);
  s.durationSec=(next-frames+e.fps)/e.fps;
  frames=next;
 });
}
export function dimensions({format,quality=1080}){
 const wide={480:854,720:1280,1080:1920,2160:3840}[quality];
 return format==='9x16'?[quality,wide]:[wide,quality];
}
export function verifyMovie(e,format,info){
 const [width,height]=dimensions({...e,format});
 const video=info.streams.find(s=>s.codec_type==='video');
 const [a,b]=String(video?.avg_frame_rate).split('/').map(Number);
 const seconds=e.scenes.reduce((n,s)=>n+Math.max(15,Math.round(s.durationSec*e.fps)),0)/e.fps;
 if(video?.width!==width||video?.height!==height||!Number.isFinite(a/b)||Math.abs(a/b-e.fps)>.1||Math.abs(info.format.duration-seconds)>.25)
  throw Error('MP4 dimensions, frame rate or duration do not match the cut.');
}
