import fs from 'node:fs';
import path from 'node:path';
import {prepareArt} from './art-direction.mjs';
import {assignVisualWork,productionTeam,step} from './production-team.mjs';
import {specification,maxShots} from './spec.mjs';
import {verifyStoryCut} from './story.mjs';

const runId=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const exists=file=>fs.statSync(file,{throwIfNoEntry:false})?.size>0;

// Keep recovery data in the same atomic write as the frames it describes.
// Never save account settings, voice credentials or automatic delivery instructions.
export function snapshot(episode,{style,guide,topic,art},stage='visuals',cues){
 return {...episode,checkpoint:{version:1,style,guide,topic,art,stage,cues}};
}

// Older runs saved only the episode in storyboard.json, after each approved shot.
function legacy(dir,e){
 const style=e.scenes[0]?.style;
 if(!style||!e.story||!e.artDirection)throw Error('No saved animation direction.');
 const live=path.join(dir,'live.json');
 const art=read(path.join(dir,'agent-'+step.art+'.txt'));
 return {style,topic:(fs.existsSync(live)&&read(live).topic)||e.title,
  art:{...art,direction:e.artDirection},stage:'visuals'};
}

export function checkpoints(root,assets='public'){
 function open(id){
  if(typeof id!=='string'||!runId.test(id))throw Error('Select an unfinished production.');
  const dir=path.join(root,id),file=path.join(dir,'storyboard.json');
  if(fs.existsSync(path.join(dir,'result.json'))||!fs.existsSync(file))throw Error('This production is no longer paused. Refresh History.');
  const {checkpoint,...episode}=read(file);
  const e=episode;
  if(e.id!==id||!e.story||!Array.isArray(e.scenes)||!e.scenes.length||e.scenes.length>maxShots)
   throw Error('Incomplete storyboard.');
  specification(e);
  verifyStoryCut(e);
  const info=checkpoint??legacy(dir,e);
  if((checkpoint&&info.version!==1)||!['visuals','sound','mix','finish'].includes(info.stage)||
     !info.style||typeof info.topic!=='string'||!info.topic.trim())throw Error('Incomplete production settings.');
  const art=prepareArt(info.art,false);
  const record=read(path.join(dir,'skills.json'));
  const creative=['creative','spatial'].includes(e.animation);
  let completed=0,voiced=0,issue='';
  for(const [i,s] of e.scenes.entries()){
   if(s.audioFile){
    voiced++;
    if(!/^audio\/[a-zA-Z0-9_./-]+$/.test(s.audioFile)||s.audioFile.includes('..')||!exists(path.join(assets,s.audioFile)))
     issue||='Missing narration for shot '+(i+1)+'. Restore its audio file to continue.';
   }
   const m=s.motionCode;
   if(creative?!m:!s.film)continue;
   if(completed!==i||!s.art||!s.film||s.style!==info.style)throw Error('Inconsistent storyboard sequence.');
   if(creative&&(!/^[a-f0-9]{64}$/.test(m.hash)||m.format!==e.format||
     m.frames!==Math.max(15,Math.round(s.durationSec*e.fps))||m.inspection?.hash!==m.hash||
     !exists(path.join(assets,'motion',m.hash+'.json.gz'))))
    issue||='Check the saved animation for shot '+(i+1)+' before continuing.';
   completed++;
  }
  if((voiced||e.voiceFit)&&voiced!==e.scenes.length)issue||='The saved narration is incomplete.';
  if(info.stage!=='visuals'&&completed!==e.scenes.length)throw Error('Missing storyboard shots.');
  if(info.stage==='mix'&&!Array.isArray(info.cues))throw Error('Missing sound mix.');
  const meta={id,title:e.title,time:fs.statSync(file).mtimeMs,style:info.style,format:e.format,
   duration:e.duration,total:e.scenes.length,completed,voiced,stage:info.stage,issue};
  return {meta,episode,record,art,guide:info.guide,topic:info.topic,cues:info.cues,creative};
 }
 function list(){
  return fs.readdirSync(root).filter(run=>runId.test(run)&&!fs.existsSync(path.join(root,run,'result.json'))&&
   fs.existsSync(path.join(root,run,'storyboard.json'))).flatMap(id=>{
    try{return [open(id).meta]}
    catch{return [{id,title:'Unreadable storyboard',time:fs.statSync(path.join(root,id,'storyboard.json')).mtimeMs,
     issue:'Cannot load saved progress. The original files have been kept.'}]}
   }).sort((a,b)=>b.time-a.time);
 }
 return {open,list};
}

export function pausedProduction({meta,episode,creative}){
 const agents=productionTeam();
 const visual=assignVisualWork(agents,creative,creative);
 const done=(i,note)=>Object.assign(agents[i],{state:'done',note});
 done(step.script,meta.total+' scenes · approved script');
 done(step.art,'Saved visual direction');
 if(meta.voiced)done(step.voice,meta.voiced+' saved takes');
 else Object.assign(agents[step.voice],{state:'skipped',note:'No narration requested'});
 const progress=meta.completed+' of '+meta.total+' shots saved';
 Object.assign(agents[visual],{state:meta.completed===meta.total?'done':'paused',note:progress});
 return {id:meta.id,style:meta.style,format:meta.format,mode:'manual',status:'paused',
  episode,agents,logs:[{i:visual,time:meta.time,note:progress}],checkpoint:meta};
}
