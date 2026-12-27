import {directions as explainerDirections} from './explainer-directions.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {seriesQueue} from './series.mjs';
import {voiceStore} from './voices.mjs';
const profiles=voiceStore();
import {cast} from './cast.mjs';
const portraits=new Set(cast.map(member=>member.src));
import {budget,direct,draftSchema,reviewStory,spokenWords,verifyStoryCut,wordCount} from './story.mjs';
import {channelVoice} from './skills.mjs';
import {askAgent,providerStatus,selectProvider,testProvider} from './providers.mjs';
import {schedule} from './research.mjs';
import {guide as editorial,hooks,line,pacing} from './skills.mjs';
import {workbench} from './workbench.mjs';
import {revisions} from './revisions.mjs';
import {save as atomicSave} from './research.mjs';
import {available as postReady,applyMix,design,critique,generateEffects} from './post.mjs';
import {specification,batches,maxShots,timeScript,verifyMovie} from './spec.mjs';
import {engines,scriptPlan,shotFields,filmPrompt,attachShot} from './film.mjs';
import {overview,handle,publishAutomatic} from './publisher.mjs';
import {instagramToken,callback as metaCallback,finishMeta} from './instagram.mjs';
import {chooseDestinations} from './destinations.mjs';
import {account,tokenFor} from './channel.mjs';
import {approvals,applyScript,applyVisuals,autoSettings,automate,copyForReview,allowUpload,manualSource} from './flow.mjs';
import {directShot,compileMotion,creativeAgent,retimeMotion} from './creative.mjs';
import {sequencePlanner} from './shot-direction.mjs';
import {executable as lipTool} from './lips.mjs';
import {conversation} from './live.mjs';
const gates=approvals();
let chat;

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const lib=process.env.LEMO_OPUSCAR_HOME || path.join(os.homedir(),'lemo-opuscar');
const read=p=>fs.readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p));
const write=atomicSave;
const output='out/desk';
fs.mkdirSync(output,{recursive:true});
const queue=seriesQueue(output+'/series.json',write);
await build({entryPoints:['studio/app.jsx'],bundle:true,minify:true,outdir:'studio/dist',loader:{'.woff2':'file'},define:{'process.env.NODE_ENV':'"production"'}});
const styleRoot=path.join(lib,'styles');
const catalogue=(fs.existsSync(styleRoot)?fs.readdirSync(styleRoot):[]).filter(k=>/^[a-z0-9-]+$/.test(k)&&fs.existsSync(path.join(lib,'styles',k,'style.json'))).flatMap(k=>{try{
 const {en,category_en,uses,num}=json(path.join(lib,'styles',k,'style.json'));
 return [{slug:k,name:en,group:category_en,uses,num}]}catch{console.warn('Skipping unreadable style',k);return []}
}).sort((a,b)=>Number(a.num)-Number(b.num));
const styles=new Map(catalogue.map(x=>[x.slug,x]));
const episodes=fs.readdirSync('episodes').filter(f=>f.endsWith('.json'));
const templates=episodes.flatMap(file=>{
 try{
  const episode=json('episodes/'+file);
  if(!Array.isArray(episode.scenes)||!episode.scenes.length||episode.scenes.some(s=>s.motionCode?.assets?.length))return [];
  const hash=episode.scenes[0].motionCode?.hash;
  const poster=/^[a-f0-9]{64}$/.test(hash)&&fs.existsSync('public/motion/'+hash+'-hero.png')?'/motion/'+hash+'-hero.png':undefined;
  return [{file,title:episode.title||file.replace(/\.json$/,'').replace(/[-_]/g,' '),count:episode.scenes.length,poster}];
 }catch{return []}
});
const svgData=s=>'data:image/svg+xml;base64,'+Buffer.from(s).toString('base64');
function loadEpisode(file){
 if(!episodes.includes(file)) throw Error('Choose an episode');
 const e=json('episodes/'+file);
 if(file==='sample-petrol-pump.json'){
   e.title='Petrol Pump Economics';
   e.scenes[0].art={background:'#102339',ink:'#fff6e1',accent:'#ff9651',title:e.scenes[0].data.headline,focus:e.scenes[0].data.highlightText,motion:'tilt',face:'sans',image:svgData(read('studio/pump.svg'))};
 }
 return e;
}
function studioAsk(schema,prompt,image){
 if(busy&&state.status==='cancelled')throw Error('Cancelled');
 if(state?.usage)state.usage.agentRequests++;
 return askAgent(schema,prompt,{image,children});
}
function config(){
 const env=fs.existsSync('.env')?requireEnv(read('.env')):{};
 const key=process.env.SARVAM_API_KEY||env.SARVAM_API_KEY;
 return {voiceProfiles:profiles.list(),persistVoices:profiles.persistent,sarvam:!!key&&!key.startsWith('your_'),voice:!!(process.env.SARVAM_VOICE_ID||env.SARVAM_VOICE_ID),agentReady:providerStatus().ready,provider:providerStatus().label};
}
function requireEnv(raw){
 return Object.fromEntries(raw.split(/\r?\n/).filter(l=>/^SARVAM_/.test(l)).map(l=>[l.split('=')[0],l.slice(l.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')]));
}
const tasks=['Script editor','Art director','Illustrator','Voice artist','Sound Designer','Video editor','Quality check','Video Critic'];
const blank=()=>tasks.map(name=>({name,state:'waiting',note:'Waiting'}));
let state={status:'idle',agents:blank(),logs:[],episode:null,style:'original',format:'16x9'};
const history=()=>fs.readdirSync(output).filter(k=>/^[a-f0-9-]{36}$/.test(k)).flatMap(k=>{
 const dir=output+'/'+k;
 if(!fs.existsSync(dir+'/result.json'))return [];
 try{const record=json(dir+'/result.json');if(record?.id===k&&json(dir+'/episode.json')?.scenes?.length)return [record]}
 catch{console.warn('Skipping unreadable project',k)}
 return [];
}).sort((a,b)=>b.time-a.time);
function validateVoice(voice){
 if(typeof voice==='string'&&voice.startsWith('tts-')){
  check(profiles.list().some(p=>p.id===voice),'Voice profile unavailable. Choose a saved voice.');
 }else check(config().sarvam&&/^svc-[a-z0-9-]+$/i.test(voice||''),'Choose a saved voice.');
}
function synthesize(file,voice,pace,fit=false,progress){
 validateVoice(voice);
 if(voice.startsWith('tts-'))return command('python',['-u','scripts/tts_profile.py',file],JSON.stringify({profile:profiles.resolve(voice),pace:pace??1,fit}),progress);
 return command('python',['-u','scripts/tts_sarvam.py',file,'--voice-id',voice,...(pace?['--pace',String(pace)]:[]),...(fit?['--fit']:[])],'',progress);
}
async function previewVoice({id,text}){
 check(typeof text==='string'&&text.trim()&&text.length<=240,'Enter up to 240 characters.');
 const dir=fs.mkdtempSync(path.join(output,'speech-'));
 const episodeId=randomUUID(),file=path.join(dir,'preview.json');
 try{
  write(file,{id:episodeId,scenes:[{id:'preview',narration:text}]});
  await synthesize(file,id);
  const audio=json(file).scenes[0].audioFile;
  return {url:'/'+audio};
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
async function programShot(params){
 const {e,progress}=params;
 const dir=path.join(output,e.id,'programs');
 await directShot({...params,ask:creativeAgent(studioAsk,dir,progress),compile:input=>compileMotion(input,children)});
}
const revise=revisions({
 async recording(id){
  check(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id),'Choose a voice recording.');
  const audioFile='audio/recordings/'+id+'.wav';
  const voiceSeconds=Number(await command('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0','public/'+audioFile]));
  check(voiceSeconds>0&&voiceSeconds<=600,'Use a recording up to 10 minutes long.');
  return {audioFile,voiceSeconds,durationSec:Math.max(.5,voiceSeconds+.15)};
 },
 generateEffects:requests=>generateEffects(command,requests),
 programShot,
 verify,verifyArt,styleGuide:slug=>{
  check(slug==='original'||styles.has(slug),'Select a valid style.');
  return slug==='original'?'Original editorial vector graphics':read(path.join(lib,'styles',slug,'STYLE.md'));
 },
 async voice(episode,voice,pace){
  const dir=output+'/'+episode.id;
  fs.mkdirSync(dir,{recursive:true});
  const file=dir+'/voice-input.json';
  write(file,episode);
  try{
   await synthesize(file,voice,pace);
   return json(file);
  }finally{fs.unlinkSync(file)}
 }
});
const lastCut=history()[0];
if(lastCut&&fs.existsSync(output+'/'+lastCut.id+'/episode.json')){
 state={...state,...lastCut,status:'done',episode:json(output+'/'+lastCut.id+'/episode.json'),
  agents:blank().map(a=>({...a,state:'skipped',note:'Restored from history'}))};
}
let children=new Set(),busy=false;
function event(i,status,note){
 const a=state.agents[i];
 if(state.status==='cancelled') throw Error('Cancelled');
 if(status==='working'&&a.state!=='working')a.start=Date.now();
 Object.assign(a,{state:status,note});
 state.logs.unshift({i,note,time:Date.now()});
 state.logs=state.logs.slice(0,80);
}
function stop(){
 for(const child of children){
  if(process.platform==='win32')spawn('taskkill.exe',['/pid',String(child.pid),'/t','/f'],{windowsHide:true});
  else child.kill();
 }
}
function command(program,args,input='',onLine=()=>{},cwd=process.cwd()){
 return new Promise((resolve,reject)=>{
  if(state.status==='cancelled'&&busy)return reject(Error('Cancelled'));
  const c=spawn(program,args,{windowsHide:true,cwd,env:{...process.env,PYTHONUTF8:'1'}});
  children.add(c);
  let lines='',err='',out='';
  c.stdin.on('error',()=>{}); c.stdin.end(input);
  c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
  c.stdout.on('data',d=>{out=(out+d).slice(-60000);lines+=d;const parts=lines.split(/[\r\n]+/);lines=parts.pop();for(const l of parts)if(l&&state.status!=='cancelled')onLine(l)});
  c.stderr.on('data',d=>err=(err+d).slice(-2400));
  c.on('error',reject);
  c.on('close',code=>{children.delete(c);code===0?resolve(out):reject(Error((err||out||program+' stopped').slice(-450)))});
 });
}
const check=(v,msg)=>{if(!v)throw Error(msg)};
const clean=(s,max)=>{check(typeof s==='string'&&s.trim()&&s.length<=max,'Invalid agent text. Try a shorter brief.');return s.trim()};
async function agent(i,dir,prompt,count,part=0){
 const suffix=part?'-part'+(part+1):'';
 const result=path.resolve(dir,'agent-'+i+suffix+'.txt');
 const shape=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
 const fields=names=>shape(Object.fromEntries(names.split(' ').map(k=>[k,{type:'string'}])));
 const schema=[
  draftSchema(count,part),
  fields('background ink accent face motion direction'),
  shape({shots:{type:'array',minItems:count,maxItems:count,items:shotFields(shape,{type:'string'})}})
 ][i];
 const schemaPath=path.resolve(dir,'schema-'+i+suffix+'.json');
 write(schemaPath,schema);
 event(i,'working',providerStatus().label+' started a new turn');
 const data=await studioAsk(schema,'Produce original work without existing characters or logos.\n'+prompt);
 write(result,data);
 return data;
}
async function task(i,label,fn){
 event(i,'working',label);
 try{const result=await fn();event(i,'done',result)}
 catch(e){if(state.status!=='cancelled')event(i,'failed',e.message);throw e}
}
async function pair(...jobs){
 const result=await Promise.allSettled(jobs);
 const failure=result.find(j=>j.status==='rejected');
 if(failure) throw failure.reason;
}
function briefScene(s,i){
 const narration=clean(s.narration,360);
 return {id:'shot-'+(i+1),chapter:clean(s.chapter,20),type:'hook',narration,speechText:clean(s.speechText,420),durationSec:Math.max(3,Math.ceil(narration.split(/\s+/).length/2.6)),data:{kicker:'Chapter '+(i+1),headline:clean(s.title,32),highlightText:clean(s.focus,22),subline:''}};
}
function verifyArt(image){
 check(typeof image==='string'&&image.length<60000&&/^<svg\b/.test(image)&&image.endsWith('</svg>')&&image.includes('http://www.w3.org/2000/svg')&&!/<(?:script|foreignObject|image|style|animate|set|use)|href=|on\w+=|<!/i.test(image),'Invalid vector illustration. Retry this style.');
 return svgData(image.replace(/^<svg\b([^>]*)>/,(_,attrs)=>'<svg width="800" height="800" '+attrs.replace(/\s(?:width|height)\s*=\s*['"][^'"]*['"]/gi,'')+'>'));
}
function verify(e){
 for(const media of [e.bgmFile,...e.scenes.flatMap(s=>s.sfx?.map(c=>c.file)||[])]){
  if(media?.startsWith('sfx/paisa-'))check(fs.existsSync('public/'+media),'Add your own recording at public/'+media+' or choose an available effect.')
 }
 check(e.scenes.length>0&&e.scenes.length<=maxShots,'Choose an episode with 1–300 scenes.');
 for(const s of e.scenes){
   check(/^[a-zA-Z0-9_-]+$/.test(s.id)&&Number.isFinite(s.durationSec)&&s.durationSec>0,'Invalid scene ID or timing');
   if(s.type==='waterfall'){
     let n=0;for(const step of s.data.steps){if(step.isTotal)check(n===step.amount,'Waterfall total differs from deductions');else n+=step.amount}
   }
 }
}
async function produce(options,dir,automatic=false){
 const {file,brief,style,format,voice,hook}=options;
 const spec=specification(options);
 const spatial=spec.animation==='spatial',creative=spatial||spec.animation==='creative';
 if(spatial&&voice&&spec.speechMode!=='off')check(fs.existsSync(lipTool),'Rhubarb is missing. Run scripts/install-lips.ps1 or choose off-screen narration.');
 if(creative)state.agents[2].name='Creative Animator';
 const useAI=creative||!!brief||style!=='original';
 const e=brief?{title:brief.slice(0,64),channelHandle:'',scenes:[]}:loadEpisode(file);
 Object.assign(e,spec);
 if(!brief){
  for(const shot of e.scenes)if(shot.motionCode&&shot.motionCode.format!==format){
   shot.motionCode.frames=-1;shot.motionCode.format=format;
  }
 }
 if(!brief)e.duration=e.scenes.reduce((total,s)=>total+s.durationSec,0);
 e.id=state.id;
 const writing=['script',...(spec.kind==='short'?['shorts']:[])];
 const record={writing:brief?writing.map(n=>'yt-'+n):['yt-script'],source:brief?'Generated script':'Existing opening only'};
 let art,alternatives=[];
 const explainer=explainerDirections[spec.explainer];
 const guide=style==='original'?(creative?'Choose a coherent visual language for this brief. Specify the recurring subject, scale, palette and lighting motivation. Carry these choices across cuts while varying the viewpoint.':'Contemporary editorial illustration, dark navy, vivid orange, cream typography.'):read(path.join(lib,'styles',style,'STYLE.md'));
 const topic=brief||e.title;
 state.live.topic=topic;
 const text=()=>e.scenes.map(s=>s.narration);
 const storyAgent=creativeAgent(studioAsk,path.join(dir,'editorial'),()=>{});
 const checkDraft=async()=>{
  event(0,'working','Director · checking the spoken story against the hook and title');
  e.storyReview=await reviewStory(e,e.wordBudget,brief,storyAgent,channelVoice);
  write(dir+'/story-review.json',e.storyReview);
  return e.storyReview.ok;
 };
 const draft=async(feedback='')=>{
  for(let attempt=0;attempt<3;attempt++){
   const data=await scriptPlan(spec,brief,hook,editorial(...writing),(prompt,count,part)=>agent(0,dir,prompt+chat.scriptNotes('Script editor'),count,part),note=>event(0,'working',note),{story:e.story,limit:e.wordBudget,feedback});
   e.title=clean(data.title,100);
   try{e.scenes=data.scenes.map(briefScene)}
   catch(err){feedback=err.message+' Check all field lengths.';continue}
   alternatives=data.alternatives.filter(a=>a.caption?.trim()&&a.spoken?.trim()&&/[\u0900-\u097f]/.test(a.spoken)&&wordCount(a.spoken)<=e.wordBudget.opening+2);
   timeScript(e);
   if(await checkDraft()){
    write(dir+'/treatment.json',{spec,...data,story:e.story,review:e.storyReview,wordBudget:e.wordBudget});
    record.hooks=await hooks([e.scenes[0].narration,...alternatives.map(a=>a.caption)]);
    return;
   }
   feedback=e.storyReview.reason;
   event(0,'working','Script rewrite · '+feedback);
  }
  throw Error('Script stopped before narration. '+feedback);
 };
 await task(0,brief?'Planning the question and its answer':'Checking the episode',async()=>{
   if(brief){
    e.wordBudget=budget(spec,voice?3.4:2.5);
    e.story=await direct(spec,brief,hook,storyAgent,channelVoice);
    write(dir+'/story.json',e.story);
    await draft();
   }else record.hooks=await hooks([e.scenes[0].narration]);
   verify(e);
   state.episode=structuredClone(e);
   return e.scenes.length+' scenes · '+(brief?'story reviewed · '+spokenWords(e.scenes)+' words':'timing checked');
 });
 await task(1,useAI?'Directing the reviewed story':'Reading the design system',async()=>{
   if(!useAI)return 'Sunny Original · '+(explainerDirections[e.explainer]?.title||'saved visuals');
   const medium=spatial?'fully three-dimensional animated film with perspective, custom geometry, material response and articulated movement. Speaker direction '+spec.speechMode:
    creative?'custom-coded animated film with vector drawings, gesture and camera choreography':engines(style)+' film';
   art=await agent(1,dir,[
    'Direct this '+spec.kind+' '+medium+'. Runtime '+e.duration+' seconds, '+format+'. Follow the actual subject and visual intent in the brief.',
    'Give the animator a consistent design for the setting, lighting source and recurring subjects. Specify proportions, materials, colors and identifying details. Describe how motion, framing and light evolve across cuts. Preserve any verified quantities and physical relationships in the script.',
    'Choose legible colors. Return background, ink and accent as six-digit hex colors, face as mono, sans or serif, motion as draft, pan, tilt or zoom, and a concise direction under 3500 characters.',
    guide,explainer?.guide,chat.scriptNotes('Art director'),JSON.stringify({topic,story:e.story,lines:text()})
   ].filter(Boolean).join('\n'));
   for(const k of ['background','ink','accent'])check(/^#[0-9a-f]{6}$/i.test(art[k]),'Invalid art colors');
   clean(art.direction,3500);
   return art.direction.slice(0,160);
 });
 const filePath=path.join(dir,'episode.json');
 const narrate=async()=>{
   if(!voice){event(3,'skipped','No narration requested');return}
   await task(3,'Recording narration',async()=>{
    if(state.usage)state.usage.spokenCharacters+=e.scenes.reduce((n,s)=>n+(s.speechText||s.narration).length,0);
    await synthesize(filePath,voice,undefined,!!brief,l=>{if(l.startsWith('[tts]'))event(3,'working',l.split(' ->')[0])});
    const voiced=json(filePath);
    if(brief){
     check(voiced.voiceFit,'Missing measured speech timing.');
     e.voiceFit=voiced.voiceFit;
     if(!e.voiceFit.fits)return 'Measured voice needs a script adjustment';
    }
    for(const [i,s] of e.scenes.entries()){
     const v=voiced.scenes[i];check(v.audioFile,'Missing voiceover for '+s.id);
     Object.assign(s,{audioFile:v.audioFile,durationSec:v.durationSec,voiceSeconds:v.voiceSeconds});
     if(v.captions?.length)s.captions=v.captions;else delete s.captions;
    }
    state.episode=structuredClone(e);
    return 'Voiceover · '+e.scenes.length+' complete takes'+(brief?' · '+spec.duration+'s':'');
   });
 };
 const currentCopy=()=>JSON.stringify([e.title,copyForReview(e)]);
 let checked=currentCopy(),timingNote='';
 for(let take=0;take<2;take++){
  for(;;){
   chat.stage('writing');
   if(chat.queued()){
    event(0,'working','Applying live direction to the draft');
    await chat.edit(e,art,voice,!!brief);
    record.hooks=await hooks([e.scenes[0].narration,...alternatives.map(x=>x.caption)]);
    state.episode=structuredClone(e);
    continue;
   }
   if(brief&&checked!==currentCopy()){
    await checkDraft();checked=currentCopy();
    state.episode=structuredClone(e);
    if(chat.queued())continue;
   }
   if(automatic){
    if(brief)check(e.storyReview.ok,e.storyReview.reason);
    break;
   }
   chat.stage('review');
   event(0,'done',e.storyReview?.ok===false?'Review the flagged lines':'Waiting for script and art direction approval');
   let requested=false;
   await gates.pause(state,'script',{lines:copyForReview(e),title:e.title,direction:art?.direction,alternatives,voice,scores:record.hooks,timingNote},
    edits=>{
     const next=structuredClone(e),palette=art&&{...art};
     applyScript(next,palette,edits,voice);
     if(brief)timeScript(next);
     if(edits.feedback){
      chat.direction({...edits.feedback,id:state.id},true);
      requested=true;
     }
     Object.assign(e,next);if(art)art.direction=palette.direction;
    });
   state.episode=structuredClone(e);
   if(requested)continue;
   if(brief&&checked!==currentCopy()){
    chat.stage('writing');
    await checkDraft();checked=currentCopy();state.episode=structuredClone(e);
   }
   if(chat.queued()||e.storyReview?.ok===false)continue;
   event(0,'done','Hook and script approved');break;
  }
  chat.stage('locked');
  write(filePath,e);
  if(!brief)break;
  await narrate();
  if(!voice||e.voiceFit.fits)break;
  check(!take,'The second reading could not fit naturally. Stopped before animation without cutting speech.');
  timingNote='The first reading took '+e.voiceFit.seconds+'s before pauses. The team rewrote the draft to fit '+spec.duration+'s. Approving synthesizes changed lines again.';
  e.wordBudget=budget(spec,e.voiceFit.rate);
  delete e.voiceFit;
  await task(0,'Adjusting for measured voice speed',async()=>{
    await draft(timingNote+' Keep the approved story and direction. Previous wording: '+JSON.stringify(text()).slice(0,12000));
    checked=currentCopy();state.episode=structuredClone(e);
    return 'Revised for the measured voice';
  });
 }
 if(brief)verifyStoryCut(e);
 write(filePath,e);
 record.selected=record.hooks.find(v=>v.hook===line(text()[0]))??(await hooks([text()[0]]))[0];
 record.estimatedSeconds=e.story?Math.round(spokenWords(e.scenes)/e.wordBudget.rate+e.scenes.length*.30):Math.round(text().join(' ').trim().split(/\s+/).length/2.5);
 record.voiceFit=e.voiceFit;record.storyReview=e.storyReview;
 write(dir+'/skills.json',record);
 const illustrate=()=>task(2,creative?'Planning original animation':useAI?'Drawing original shot artwork':'Preparing scene graphics',async()=>{
   if(!useAI)return 'Illustration and charts loaded';
   if(creative){
    e.artDirection=art.direction;
    const planner=sequencePlanner();
    for(const [index,s] of e.scenes.entries()){
     const progress=note=>event(2,'working','Shot '+(index+1)+'/'+e.scenes.length+' · '+note);
     chat.stage('animation',index+1);
     let direction=topic,rejected;
     for(;;){
      try{
       const liveDirection=chat.visualNotes();
       await programShot({e,index,style,guide,art,direction:direction+liveDirection,progress,rejected,planner});
       if(chat.completeVisual(s))break;
       progress('Reworking this shot with new live direction');
       rejected=undefined;
      }catch(err){
       if(automatic||state.status==='cancelled')throw err;
       rejected=err.rejected;
       chat.stage('locked');
       progress('Paused · revise the direction or retry this shot');
       await gates.pause(state,'repair',{index,reason:err.message,image:rejected?.image.slice(6)},
        edits=>{direction=topic+'\nRepair: '+err.message+'\n'+clean(edits.direction,1800)});
       chat.stage('animation',index+1);
      }
     }
     state.episode=structuredClone(e);
     write(dir+'/storyboard.json',e);
    }
    chat.stage('locked');
    return e.scenes.length+' original programs · visual review passed';
   }
   const all=text();
   for(const [part,{offset,count}] of batches(all.length,style==='hd-2d'?5:3).entries()){
    event(2,'working',engines(style)+' · staging shots '+(offset+1)+'–'+(offset+count)+' of '+all.length);
    const context={format,story:e.story,seconds:e.scenes.slice(offset,offset+count).map(s=>s.durationSec),firstShot:offset+1,previous:offset?e.scenes[offset-1].film.beat:null,shots:all.slice(offset,offset+count)};
    chat.stage('animation',offset+1);
    for(;;){
    const frames=await agent(2,dir,filmPrompt(style,guide,art,context)+chat.visualNotes(),count,part);
    check(frames.shots.length===count,'Shot count differs from narration');
   for(const [i,s] of e.scenes.entries()){
     if(i<offset||i>=offset+count)continue;
     attachShot(s,frames.shots[i-offset],i,style,art,verifyArt);
   }
   if(chat.completeVisual(e.scenes[offset]))break;
   }
   state.episode=structuredClone(e);
   }
   chat.stage('locked');
   return e.scenes.length+' animated shots · '+engines(style);
 });
 if(automatic){
   if(brief)await illustrate();
   else if(creative){await narrate();await illustrate()}
   else await pair(illustrate(),narrate());
 }else{
   await illustrate();
   let focusIndex=0;
   for(;;){
    event(2,'done','Waiting for storyboard approval');
    let rewrite;
    await gates.pause(state,'visuals',{voice,focusIndex,labels:e.scenes.map(s=>s.art?{title:s.art.title,focus:s.art.focus,camera:s.film?.camera,set:s.film?.set,action:s.film?.action,light:s.film?.light}:null)},
     edits=>{
      if(edits.rewrite){
       const {index,direction}=edits.rewrite;
       check(creative&&Number.isInteger(index)&&e.scenes[index]?.motionCode,'Select a programmed scene.');
       rewrite={index,direction:clean(direction,1800)};
      }
      applyVisuals(e,edits);
     });
    if(!rewrite)break;
    focusIndex=rewrite.index;
    const scene=e.scenes[focusIndex],prior=structuredClone(scene);
    const progress=note=>event(2,'working','Shot '+(focusIndex+1)+' · '+note);
    try{
     await programShot({e,...rewrite,style,guide,art,progress});
     scene.art.title=prior.art.title;scene.art.focus=prior.art.focus;
     state.rewriteError='';
    }catch(err){
     if(state.status==='cancelled')throw err;
     e.scenes[focusIndex]=prior;
     state.rewriteError='Kept the previous shot. '+err.message;
    }
    state.episode=structuredClone(e);write(dir+'/storyboard.json',e);
   }
   delete state.rewriteError;
   state.episode=structuredClone(e);
   write(filePath,e);
   event(2,'done','Storyboard approved');
   if(!brief)await narrate();
 }
 if(creative||e.scenes.some(s=>s.motionCode))await retimeMotion(e,input=>compileMotion(input,children),note=>event(2,'working',note));
 if(!brief)e.duration=e.scenes.reduce((total,s)=>total+Math.max(15,Math.round(s.durationSec*e.fps)),0)/e.fps;
 if(creative||e.scenes.some(s=>s.motionCode))event(2,'done','Animation timing matched');
 if((!automatic||state.series)&&!postReady())event(4,'skipped','Optional sound tools missing · keeping existing audio');
 else await task(4,'Earshot · scoring the storyboard',async()=>{
   const progress=note=>event(4,'working',note);
   const ask=useAI?creativeAgent(studioAsk,path.join(dir,'sound'),()=>progress('Choosing effects and sync points')):null;
   const cues=await design(e,style,ask,progress,requests=>{
    if(requests.some(Boolean))progress('Earshot · synthesizing scene-specific effects');
    return generateEffects(command,requests);
   });
   const mix={levels:cues.map(c=>c.volume)};
   if(!automatic&&cues.length){
    progress('Waiting for sound approval');
    await gates.pause(state,'sound',{cues},edits=>applyMix(e,cues,edits));
   }else applyMix(e,cues,mix);
   state.episode=structuredClone(e);
   return e.scenes.reduce((n,s)=>n+(s.sfx?.length||0),0)+' cues · voice-aware mix';
 });
 event(5,'working','yt-edit · checking narration timing');
 try{
  record.edit=await pacing(e);
  record.timing=record.edit?record.edit.cuts.length+' possible trims':'No timed speech · add subtitles in Skills';
 }catch{record.timing='Audio timing unavailable · add subtitles in Skills'}
 event(5,'working','yt-edit · '+record.timing);
 write(dir+'/skills.json',record);
 if(automatic&&spec.kind==='short')check(e.scenes.reduce((n,s)=>n+Math.round(s.durationSec*e.fps),0)<=180*e.fps,'Narration exceeds 3 minutes. Shorten the script before publishing.');
 state.episode=e;write(filePath,e);
 return finish(e,format,dir,automatic);
}
async function finish(e,format,dir,exportVideo){
 const movie='out/'+e.id+'-'+format+'.mp4';
 await task(5,exportVideo?'Rendering in Remotion':'Building the timeline',async()=>{
   verifyStoryCut(e);
   if(['creative','spatial'].includes(e.animation))for(const s of e.scenes){
    const motion=s.motionCode;
    if(e.animation==='spatial')check(motion?.spatial&&(!motion.speakers||!s.audioFile||e.speechMode==='off'||s.lipSync?.file===s.audioFile),'Check 3D animation and voice timing in '+s.chapter);
    check(motion&&/^[a-f0-9]{64}$/.test(motion.hash)&&motion.frames===Math.max(15,Math.round(s.durationSec*e.fps))&&fs.existsSync('public/motion/'+motion.hash+'.json.gz'),'Missing animation or timing mismatch in '+s.chapter);
   }
   if(!exportVideo)return 'Interactive cut ready';
   await command('python',['-u','scripts/render_episode.py',dir+'/episode.json','--format',format,'--reuse'],'',line=>{
    if(/^\[(render|concat|master)\]/.test(line))event(5,'working',line);
    else if(/^Rendered\s+\d+\/\d+/.test(line))state.agents[5].note=line.split(',')[0];
   });
   return 'MP4 assembled';
 });
 await task(6,'Checking timing and media',async()=>{
   verify(e);
   if(!exportVideo)return 'Timing checked · review the script';
   const info=JSON.parse(await command('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,width,height,avg_frame_rate','-of','json',movie]));
   verifyMovie(e,format,info);
   event(6,'working',e.quality+'p · '+e.fps+' fps verified');
   if(e.bgmFile||e.scenes.some(s=>s.audioFile||s.sfx?.length))check(info.streams.some(s=>s.codec_type==='audio'),'Audio missing');
   state.movie='/'+movie;
   return 'Duration and tracks verified';
 });
 if(!exportVideo)event(7,'skipped','Runs on the exported MP4');
 else if(!postReady()&&state.mode!=='auto')event(7,'skipped','Optional critic unavailable');
 else await reviewExport(e,dir,movie,true);
 const meta={...(e.explainer?{explainer:e.explainer}:{}),...(state.usage?{usage:state.usage}:{}),...fs.existsSync(dir+'/result.json')?json(dir+'/result.json'):{},critic:state.critic,id:e.id,animation:e.animation,kind:e.kind,duration:e.duration,fps:e.fps,quality:e.quality,title:e.title,time:Date.now(),style:state.style,format,movie:state.movie,topic:state.topic,mode:state.mode};
 write(dir+'/result.json',meta);
}
async function reviewExport(e,dir,movie,repair=false){
 await task(7,'Reviewing the exported cut',async()=>{
   const progress=note=>event(7,'working',note);
   const hasAudio=!!(await command('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',movie])).trim();
   const ask=(state.mode==='auto'||!repair||process.env.SUNNY_AI_REVIEW==='1')&&config().agentReady?creativeAgent(studioAsk,path.join(dir,'critic'),()=>progress('AI · reviewing sampled frames')):null;
   try{
    state.critic=await critique({movie,dir,e,hasAudio,command,ask,progress,repair});
    check(state.status!=='cancelled','Cancelled');
   }catch(error){
    if(state.status==='cancelled')throw error;
    state.critic={blocked:true,issues:[{at:0,blocking:true,message:'Review incomplete. '+error.message.slice(-280)}]};
   }
   write(dir+'/critic.json',state.critic);
   return state.critic.blocked?'Needs review · automatic upload stopped':state.critic.samples+' frames sampled · '+state.critic.issues.length+' notes';
 });
 if(!repair)write(dir+'/result.json',{...json(dir+'/result.json'),critic:state.critic});
}
async function voiceList(includeSarvam=true){
 const saved=profiles.list();
 if(!includeSarvam||!config().sarvam)return saved;
 try{
 const lines=await command('python',['scripts/tts_sarvam.py','--list-voices']);
 return saved.concat(lines.split(/\r?\n/).map(l=>l.match(/^([* ])\s+(svc-[\w-]+)\s+(.+?)\s+\(active\)/)).filter(Boolean).map(m=>({id:m[2],name:m[3],selected:m[1]==='*'})));
 }catch(e){if(saved.length)return saved;throw e}
}
async function fly(settings,dir){
 const id=state.id;
 const guard=()=>{
  check(state.id===id&&state.status==='running'&&state.mode==='auto','Autopilot stopped');
  chooseDestinations(settings.destinations,account().destinations,settings.instagramNow);
 };
 const progress=note=>{state.phase=note;state.logs.unshift({i:7,note,time:Date.now(),source:'Autopilot'})};
 const beforeUpload=()=>allowUpload(state,gates,guard,progress);
 const published=await automate(settings,{
  dir,guard,progress,history,styles:['original',...styles.keys()],
  authenticate:async()=>{check((await voiceList(!settings.voice.startsWith('tts-'))).some(v=>v.id===settings.voice),'Voice no longer available.');for(const dest of chooseDestinations(settings.destinations,account().destinations,settings.instagramNow)){guard();await (dest.platform==='youtube'?tokenFor(dest.id):instagramToken(dest.id))}},
  build:async plan=>{
   guard();Object.assign(state,{style:plan.style,topic:plan.topic,reason:plan.reason,phase:'Producing · '+plan.topic});
   await produce({...settings,...plan},dir,true);
   return {blocked:state.critic?.blocked};
  },
  deliver:(plan,step)=>publishAutomatic(id,settings,step,guard,beforeUpload)
 });
 if(!published){
  state.mode='manual';state.phase='Manual control · no upload started';
  write(dir+'/result.json',{...json(dir+'/result.json'),mode:'manual'});return;
 }
 state.delivery=published;
 write(dir+'/result.json',{...json(dir+'/result.json'),delivery:published});
 progress(published.complete?'Delivery complete':'Some deliveries need attention in Publisher');
}
function continueSeries(){
 const item=queue.next(history());
 if(item)run(item.body,item);
}
function run(body,item=null){
 check(!busy,'Finish the active render first.');
 const auto=body.action==='autopilot'?autoSettings(body,account().destinations,config()):null;
 if(auto){
   check(!auto.style||auto.style==='original'||styles.has(auto.style),'Unknown style');
   const id=randomUUID();
   fs.mkdirSync(output+'/'+id);
   state={id,agents:blank(),logs:[],episode:null,style:'original',format:auto.format,status:'running',mode:'auto',target:auto.channelName,privacy:auto.privacy};
 }else
 if(body.action==='critique'){
   const saved=history().find(r=>r.id===body.id);
   check(saved&&saved.movie==='/out/'+saved.id+'-'+saved.format+'.mp4'&&['16x9','9x16'].includes(saved.format)&&fs.existsSync(saved.movie.slice(1)),'Choose an exported cut.');
   state={...saved,mode:'manual',episode:json(output+'/'+saved.id+'/episode.json'),status:'running',logs:[],agents:blank().map(a=>({...a,state:'skipped',note:'Existing export'}))};
 }else if(body.action==='export'){
   const saved=history().find(r=>r.id===body.id);
   check(saved&&!saved.movie,'Choose a saved preview without a finished MP4');
   if(state.id!==saved.id||state.status!=='done'){
     state={...saved,episode:json(output+'/'+saved.id+'/episode.json'),status:'done',logs:[],agents:blank().map(a=>({...a,state:'skipped',note:'Restored from preview'}))};
   }
   check(state.status==='done'&&!state.movie,'Build a preview first');
   state.status='running';state.agents.splice(5,3,...blank().slice(5));
 }else{
   check(body.style==='original'||styles.has(body.style),'Unknown style');
   check(['16x9','9x16'].includes(body.format),'Unknown format');
   if(body.voice)validateVoice(body.voice);
   Object.assign(body,specification(body),manualSource(body,templates.map(t=>t.file)));
   const id=randomUUID();
   fs.mkdirSync(output+'/'+id);
   state={id,agents:blank(),logs:[],episode:body.brief?null:loadEpisode(body.file),style:body.style,format:body.format,status:'running',mode:'manual'};
 }
 if(item){
  state.series=item.start(state.id);
  state.usage={agentRequests:0,spokenCharacters:0};
 }
 busy=true;
 const dir=output+'/'+state.id;
 const active=state;
 chat=conversation(active,dir,creativeAgent(studioAsk,path.join(dir,'live-turns'),()=>{}),note=>{
  active.logs.unshift({i:0,source:'Live chat',time:Date.now(),note});active.logs.length=Math.min(active.logs.length,80);
 });
 if(['export','critique'].includes(body.action))chat.stage('locked');
 const job=auto?fly(auto,dir):body.action==='critique'?reviewExport(state.episode,dir,state.movie.slice(1)):body.action==='export'?finish(state.episode,state.format,dir,true):produce(body,dir,!!item);
 let advance=false;
 job.then(()=>{
   if(active.status==='cancelled')return;
   if(item){
    item.finish(active.id,active.usage);
    active.series=queue.status();
    advance=!active.critic?.blocked&&active.series.done<active.series.total;
   }
   active.status='done';
 }).catch(e=>{if(active.status!=='cancelled'){active.status='failed';active.error=e.message}}).finally(()=>{
  try{chat?.close()}catch(err){console.error('Live chat history unavailable',err.message)}
  chat=null;busy=false;
  if(advance&&active.status==='done'){
   try{continueSeries()}catch(e){active.status='failed';active.error=e.message}
  }
 });
}
const host='127.0.0.1',port=Number(process.env.SUNNY_PORT||3917),addr=host+':'+port;
const mime={'.webp':'image/webp','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.woff2':'font/woff2','.mp4':'video/mp4','.wav':'audio/wav','.mp3':'audio/mpeg','.png':'image/png','.json':'application/json'};
function sendFile(req,res,file){
 const size=fs.statSync(file).size;
 let start=0,end=size-1;
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){
  start=Number(range[1]);end=Math.min(end,Number(range[2]||end));
  if(start>end){res.writeHead(416);return res.end()}
  res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
 }
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
 res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',end-start+1);
 fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
}
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');
 const reply=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))};
 try{
  if(req.method==='GET'&&req.headers.host==='localhost:3917'&&req.url.split('?')[0]===metaCallback){
   res.setHeader('Content-Type','text/plain; charset=utf-8');
   res.setHeader('Referrer-Policy','no-referrer');
   return res.end(await finishMeta(new URL(req.url,'http://localhost:3917').searchParams)+'. Return to Sunny Studio.');
  }
  check(req.headers.host===addr&&(!req.headers.origin||req.headers.origin==='http://'+addr),'Local access only');
  const {pathname:u,search}=new URL(req.url,'http://'+addr);
  if(u==='/ready')return reply({app:'sunny-public',ready:true,editor:'studio'});
  if(req.method==='POST'){
   check(req.headers['x-paisa']==='desk','Use the studio');
   let data='';req.setEncoding('utf8');for await(const part of req){data+=part;check(data.length<(u==='/recording'?24*1024*1024:(u==='/approve'||u==='/live')?1500000:(u==='/skills'||u==='/series')?250000:32000),'Request too large')}
   const body=JSON.parse(data);
   if(u==='/recording'){
    check(!busy&&typeof body.data==='string'&&body.data.length>0&&body.data.length%4===0,'Choose a recording after the current job.');
    const id=randomUUID();
    fs.mkdirSync('public/audio/recordings',{recursive:true});
    await command('python',['scripts/import_voice.py',id],Buffer.from(body.data,'base64'));
    return reply({id});
   }
   if(u==='/live'){
    check(chat&&busy&&state.id===body.id&&state.status==='running','This production is no longer accepting messages.');
    if(body.kind==='ask')return reply(await chat.question(body));
    check(body.kind==='direct','Choose a question or direction.');
    if(state.review?.stage==='script'){
     check(body.token===state.review.token,'The draft just changed. Review it before sending feedback.');
     const review=state.review;
     gates.approve({id:state.id,token:body.token,edits:{title:review.title,direction:review.direction,lines:review.lines,...body.draft,feedback:{role:body.role,message:body.message}}});
    }else{
     check(!body.token&&body.stage===state.live.stage,'The stage has changed. Check the new scope before sending.');
     if(body.stage==='animation')check(body.shot===state.live.shot,'The current shot changed. Review the scope and send again.');
     chat.direction(body);
    }
    return reply({ok:true});
   }
   if(u==='/hold'){
    check(busy&&state.id===body.id&&state.mode==='auto'&&state.status==='running'&&!state.uploading&&!state.review,'Upload has begun or this run has ended.');
    state.hold=body.hold===true;return reply(state);
   }
   if(u==='/revise'){
    check(!busy||body.op==='status','Finish the current production before revising.');
    const result=await revise(body);
    if(result.result&&!busy)state={...result.result,episode:result.episode,status:'done',logs:[],agents:blank().map(a=>({...a,state:'done',note:'Revision saved'}))};
    return reply(result);
   }
   if(u==='/provider'){
    if(body.op==='status')return reply(providerStatus());
    if(body.op==='test')return reply(await testProvider(body));
    check(body.op==='save'&&!busy&&!overview().working&&!overview().publishing,'Wait for the active production, research or upload.');
    return reply(selectProvider(body));
   }
   if(u==='/skills')return reply(await workbench(body,history()));
   if(u.startsWith('/yt/')){
    if(busy&&state.mode==='auto')check(!['/yt/publish','/yt/save','/yt/package','/yt/connect','/yt/setup-app','/yt/connect-meta','/yt/import-meta','/yt/disconnect','/yt/scan','/yt/configure','/yt/track-channel','/yt/refresh-channels'].includes(u),'Stop Autopilot before starting another action.');
    return reply(await handle(u.slice(4),body));
   }
   if(u==='/series'){
    if(body.op==='status')return reply(queue.status());
    check(!busy,'Finish the current run first.');
    if(body.op==='clear'){queue.clear();return reply({cleared:true})}
    check(body.confirm===true&&['start','resume'].includes(body.op),'Confirm series production.');
    check(config().agentReady,'Set up an agent provider before generating episodes.');
    if(body.op==='start'){
     check(body.style==='original'||styles.has(body.style),'Unknown series style.');
     if(body.voice)validateVoice(body.voice);
     queue.create(body);
    }else if(body.changeVoice===true){
     if(body.voice)validateVoice(body.voice);
     queue.replaceVoice(body.voice||'');
    }
    continueSeries();
    return reply(state);
   }
   if(u==='/run')run(body);
   else if(u==='/approve')gates.approve(body);
   else if(u==='/cancel'){if(busy){check(body.id===state.id,'This run has changed. Refresh the studio.');state.status='cancelled';gates.stop();for(const a of state.agents)if(a.state==='working')Object.assign(a,{state:'skipped',note:'Stopped'});stop()}}
   else if(u==='/voices')return reply(await voiceList());
   else if(u==='/voice-profile'){
    check(!busy,'Finish the current production before changing voices.');
    if(body.op==='preview')return reply(await previewVoice(body));
    if(body.op==='remove')profiles.remove(body.id);
    else check(body.op==='create','Unknown voice action.');
    const id=body.op==='create'?profiles.create(body):null;
    return reply({id,voices:profiles.list()});
   }
   else throw Error('Unknown request');
   return reply(state);
  }
  if(u==='/init')return reply({catalogue,episodes,templates,config:config(),history:history(),state});
  if(/^\/cinema\/[a-z0-9-]+\.png$/.test(u))return sendFile(req,res,'public'+u);
  if(u==='/foley/arc55.wav')return sendFile(req,res,'public'+u);
  if(/^\/motion\/[a-f0-9]{64}(?:\.json\.gz|(?:-(?:hero|review))?\.png)$/.test(u))return sendFile(req,res,'public'+u);
  if(u==='/presenter-short.mp4')return sendFile(req,res,'out/host-test-9x16.mp4');
  if(u==='/spatial-demo.mp4')return sendFile(req,res,'out/motion-3d-16x9.mp4');
  if(u==='/creative-demo.mp4')return sendFile(req,res,'out/creative-demo-16x9.mp4');
  if(u==='/market-preview.mp4')return sendFile(req,res,'out/market-preview-16x9.mp4');
  if(u==='/status')return reply(state);
  if(u==='/agents')return reply(overview());
  if(/^\/out\/desk\/[a-f0-9-]{36}\/critic\/sheet\.jpg$/.test(u))return sendFile(req,res,u.slice(1));
  if(/^\/out\/desk\/[a-f0-9-]{36}\/cover\.jpg$/.test(u))return sendFile(req,res,u.slice(1));
  if(u.startsWith('/episode/')&&episodes.includes(u.slice(9)))return reply(loadEpisode(u.slice(9)));
  if(/^\/poster\/[a-z0-9-]+$/.test(u)&&styles.has(u.slice(8)))return sendFile(req,res,path.join(lib,'styles',u.slice(8),'poster.jpg'));
  if(/^\/out\/([a-f0-9-]{36}-(16x9|9x16)\.mp4|desk\/[a-f0-9-]{36}\/episode\.json)$/.test(u))return sendFile(req,res,u.slice(1));
  if(/^\/(audio|sfx|assets)\/[a-zA-Z0-9_./-]+\.(wav|mp3|png|jpg)$/.test(u)&&!u.includes('..'))return sendFile(req,res,'public'+u);
  if(portraits.has(u))return sendFile(req,res,'studio'+u);
  if(u==='/sunny.svg'){mime['.svg']='image/svg+xml';return sendFile(req,res,'studio/sunny.svg')}
  if(u==='/pump.svg'){mime['.svg']='image/svg+xml';return sendFile(req,res,'studio/pump.svg')}
  if(u==='/advanced'||u==='/advanced/'){
   res.writeHead(302,{Location:'/'+search});
   return res.end();
  }
  if(u==='/')return sendFile(req,res,'studio/index.html');
  if(u==='/app.js'||u==='/app.css'||/^\/[\w-]+\.woff2$/.test(u))return sendFile(req,res,'studio/dist'+u);
  res.writeHead(404);res.end();
 }catch(e){res.statusCode=400;reply({error:e.code==='ENOENT'?'Missing file or program':e.message})}
}).listen(port,host,()=>{console.log('Sunny Studio http://'+addr+' · '+catalogue.length+' Lemo styles');schedule()});
