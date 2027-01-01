import { studioSetting } from './environment.mjs';
import {analytics} from './analytics.mjs';
import {updateService} from './update-service.mjs';
import {providerBusy} from './providers.mjs';
import {directions as explainerDirections} from './explainer-directions.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {styleLibrary} from './style-library.mjs';
import {referenceLibrary,referenceGuide} from './reference.mjs';
import {sampleCount} from '../src/cinema/sampling.mjs';
import {referenceTiming} from './spec.mjs';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {review as reviewSession,renderSession} from './render-session.mjs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {seriesQueue} from './series.mjs';
import {voiceStore} from './voices.mjs';
const profiles=voiceStore();
import {cast} from './cast.mjs';
import {productionTeam as blank, step, assignVisualWork, resetExportSteps} from './production-team.mjs';
import {directionTarget,prepareArt} from './art-direction.mjs';
import {reviewedDraft} from './reviewed-draft.mjs';
import {checkpoints,pausedProduction,snapshot} from './checkpoints.mjs';
const portraits=new Set(cast.map(member=>member.src));
import {budget,direct,draftSchema,reviewStory,spokenWords,verifyStoryCut,wordCount} from './story.mjs';
import {channelVoice} from './skills.mjs';
import {askAgent,providerStatus,selectProvider,testProvider,selected} from './providers.mjs';
import {withUsage,usageFor} from './agent-usage.mjs';
import {schedule,researchStyle} from './research.mjs';
import {guide as editorial,hooks,line,pacing} from './skills.mjs';
import {workbench} from './workbench.mjs';
import {revisions} from './revisions.mjs';
import {save as atomicSave} from './research.mjs';
import {available as postReady,applyMix,design,critique,generateEffects} from './post.mjs';
import {specification,batches,maxShots,timeScript,verifyMovie} from './spec.mjs';
import {engines,scriptPlan,shotFields,filmPrompt,attachShot} from './film.mjs';
import {overview,handle,publishAutomatic} from './publisher.mjs';
import {zernio} from './zernio.mjs';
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
const read=p=>fs.readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p));
const write=atomicSave;
const output='out/desk';
const metrics=analytics();
fs.mkdirSync(output,{recursive:true});
const unfinished=checkpoints(output);
const queue=seriesQueue(output+'/series.json',write);
await build({entryPoints:['studio/app.jsx'],bundle:true,minify:true,outdir:'studio/dist',loader:{'.woff2':'file'},define:{'process.env.NODE_ENV':'"production"'}});
const {catalogue,guide:libraryGuide,poster:stylePoster}=styleLibrary();
const references=referenceLibrary();
const styleGuide=slug=>references.lookup(slug)?referenceGuide(references.lookup(slug).reference):libraryGuide(slug);
const styles=new Map([...catalogue,...references.all()].map(x=>[x.slug,x]));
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
async function styleAsk(schema,prompt,image,signal){
 const requests=new Set();
 const abort=()=>{for(const child of requests)child.kill()};
 signal.addEventListener('abort',abort,{once:true});
 try{return await withUsage({agent:'Style maker'},()=>askAgent(schema,prompt,{image,children:requests}))}
 finally{signal.removeEventListener('abort',abort)}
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
import {markedFrame} from './markup.mjs';
async function programShot(params){
 const {e,progress}=params;
 const dir=path.join(output,e.id,'programs');
 if(params.mark){
  const {image,hint}=await markedFrame(e,params.index,params.mark,dir);
  params.markedImage=image;
  params.direction+='\n'+hint;
 }
 const {id,model}=selected();
 const cache=params.planner?{dir:path.join(output,e.id,'pending'),provider:{id,model}}:undefined;
 await withUsage({agent:'Creative Animator',jobId:e.id,light:false},()=>directShot({...params,cache,ask:creativeAgent(studioAsk,dir,progress),compile:input=>compileMotion(input,children,reviewSession)}));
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
  return slug==='original'?'Original editorial vector graphics':styleGuide(slug);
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
const lastPaused=unfinished.list().find(r=>!r.issue);
if(lastPaused&&lastPaused.time>(lastCut?.time||0)){
 state=pausedProduction(unfinished.open(lastPaused.id));
}else if(lastCut&&fs.existsSync(output+'/'+lastCut.id+'/episode.json')){
 state={...state,...lastCut,status:'done',episode:json(output+'/'+lastCut.id+'/episode.json'),
  agents:blank('skipped','Restored from history')};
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
  const bridge=program==='python'&&args[1]==='scripts/render_episode.py'?renderSession(children,onLine):null;
  const c=spawn(program,args,{windowsHide:true,cwd,env:{...process.env,PYTHONUTF8:'1',SUN_RENDER_CHANNEL:bridge?.channel||''}});
  children.add(c);
  let lines='',err='',out='';
  c.stdin.on('error',()=>{}); if(!bridge)c.stdin.end(input);
  c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
  c.stdout.on('data',d=>{out=(out+d).slice(-60000);lines+=d;const parts=lines.split(/[\r\n]+/);lines=parts.pop();for(const l of parts)if(l&&state.status!=='cancelled'&&!bridge?.handle(l,c))onLine(l)});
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
 const data=await withUsage({agent:state.agents[i].name,jobId:state.id},()=>studioAsk(schema,'Produce original work without existing characters or logos.\n'+prompt));
 write(result,data);
 return data;
}
async function task(i,label,fn){
 event(i,'working',label);
 try{const result=await withUsage({agent:state.agents[i].name,jobId:state.id},fn);event(i,'done',result)}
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
async function produce(options,dir,automatic=false,recovered=null){
 const {file,brief,style,format,voice,hook}=options;
 const spec=specification(options);
 const reference=references.lookup(style)?.reference;
 if(reference&&brief)spec.referencePace=referenceTiming(reference,options.styleMode,spec);
 const spatial=spec.animation==='spatial',creative=spatial||spec.animation==='creative';
 if(spatial&&voice&&spec.speechMode!=='off')check(fs.existsSync(lipTool),'Rhubarb is missing. Run scripts/install-lips.ps1 or choose off-screen narration.');
 const useAI=creative||!!brief||style!=='original';
 const e=brief?{title:brief.slice(0,64),channelHandle:'',scenes:[]}:loadEpisode(file);
 Object.assign(e,spec);
 const visualStep=assignVisualWork(state.agents,creative,e.scenes.some(s=>s.motionCode));
 if(reference){
  e.referenceLook={light:reference.measures.light,color:reference.measures.color,palette:reference.palette};
  if(spec.referencePace&&reference.beats)e.referenceBeats=reference.beats;
 }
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
 const guide=style==='original'?(creative?'Choose a coherent visual language for this brief. Specify the recurring subject, scale, palette and lighting motivation. Carry these choices across cuts while varying the viewpoint.':'Contemporary editorial illustration, dark navy, vivid orange, cream typography.'):reference?referenceGuide(reference,options.styleMode):styleGuide(style);
 const topic=brief||e.title;
 state.live.topic=topic;
 const text=()=>e.scenes.map(s=>s.narration);
 const storyAgent=creativeAgent(studioAsk,path.join(dir,'editorial'),()=>{});
 const checkDraft=async()=>{
  event(step.script,'working','Director · checking the spoken story against the hook and title');
  e.storyReview=await withUsage({agent:'Director',jobId:e.id},()=>reviewStory(e,e.wordBudget,brief,storyAgent,channelVoice));
  write(dir+'/story-review.json',e.storyReview);
  return e.storyReview.ok;
 };
 const draft=async(feedback='',saved=null)=>{
  for(let attempt=0;attempt<3;attempt++){
   const tempo=spec.referencePace?'\nPlan original action to this rhythm. Shorter shots use fewer words. '+JSON.stringify(spec.referencePace)+'\n':'';
   const data=saved??await scriptPlan(spec,brief,hook,editorial(...writing)+tempo,(prompt,count,part)=>agent(step.script,dir,prompt+chat.scriptNotes('Script editor'),count,part),note=>event(step.script,'working',note),{story:e.story,limit:e.wordBudget,feedback});
   e.title=clean(data.title,100);
   try{e.scenes=data.scenes.map(briefScene)}
   catch(err){if(saved)throw err;feedback=err.message+' Check all field lengths.';continue}
   alternatives=data.alternatives.filter(a=>a.caption?.trim()&&a.spoken?.trim()&&/[\u0900-\u097f]/.test(a.spoken)&&wordCount(a.spoken)<=e.wordBudget.opening+2);
   timeScript(e);
   if(saved){
    e.storyReview=saved.review;
    write(dir+'/story-review.json',e.storyReview);
   }
   if(saved||await checkDraft()){
    write(dir+'/treatment.json',{spec,...data,story:e.story,review:e.storyReview,wordBudget:e.wordBudget});
    record.hooks=await hooks([e.scenes[0].narration,...alternatives.map(a=>a.caption)]);
    return;
   }
   feedback=e.storyReview.reason;
   event(step.script,'working','Script rewrite · '+feedback);
  }
  throw Error('Script stopped before narration. '+feedback);
 };
 await task(step.script,recovered?'Restoring reviewed script':brief?'Planning the question and its answer':'Checking the episode',async()=>{
   if(brief){
    e.wordBudget=budget(spec,voice?3.4:2.5);
    e.story=recovered?.data.story??await direct(spec,brief,hook,storyAgent,channelVoice);
    write(dir+'/story.json',e.story);
    await draft('',recovered?.data);
   }else record.hooks=await hooks([e.scenes[0].narration]);
   verify(e);
   state.episode=structuredClone(e);
   return e.scenes.length+' scenes · '+(brief?'story reviewed · '+spokenWords(e.scenes)+' words':'timing checked');
 });
 await task(step.art,recovered?'Restoring visual direction':useAI?'Directing the reviewed story':'Reading the design system',async()=>{
   if(!useAI)return 'Sun Original · '+(explainerDirections[e.explainer]?.title||'saved visuals');
   const medium=spatial?'fully three-dimensional animated film with perspective, custom geometry, material response and articulated movement. Speaker direction '+spec.speechMode:
    creative?'custom-coded animated film with vector drawings, gesture and camera choreography':engines(style)+' film';
   art=recovered?.art??await agent(step.art,dir,[
    'Direct this '+spec.kind+' '+medium+'. Runtime '+e.duration+' seconds, '+format+'. Follow the actual subject and visual intent in the brief.',
    'Give the animator a consistent design for the setting, lighting source and recurring subjects. Specify proportions, materials, colors and identifying details. Describe how motion, framing and light evolve across cuts. Preserve any verified quantities and physical relationships in the script.',
    'Choose legible colors. Return background, ink and accent as six-digit hex colors, face as mono, sans or serif, motion as draft, pan, tilt or zoom, and a concise direction under '+directionTarget+' characters.',
    guide,explainer?.guide,chat.scriptNotes('Art director'),JSON.stringify({topic,story:e.story,lines:text()})
   ].filter(Boolean).join('\n'));
   art=prepareArt(art,!automatic);
   if(recovered)write(dir+'/agent-'+step.art+'.txt',art);
   return art.direction.slice(0,160);
 });
 const filePath=path.join(dir,'episode.json');
 const narrate=async()=>{
   if(!voice){event(step.voice,'skipped','No narration requested');return}
   await task(step.voice,'Recording narration',async()=>{
    if(state.usage)state.usage.spokenCharacters+=e.scenes.reduce((n,s)=>n+(s.speechText||s.narration).length,0);
    await synthesize(filePath,voice,undefined,!!brief,l=>{if(l.startsWith('[tts]'))event(step.voice,'working',l.split(' ->')[0])});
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
    event(step.script,'working','Applying live direction to the draft');
    await withUsage({agent:chat.queued().role,jobId:e.id},()=>chat.edit(e,art,voice,!!brief));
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
   event(step.script,'done',e.storyReview?.ok===false?'Review the flagged lines':'Waiting for script and art direction approval');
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
   event(step.script,'done','Hook and script approved');break;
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
  await task(step.script,'Adjusting for measured voice speed',async()=>{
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
 return buildStoryboard({e,dir,style,guide,topic,art,record,creative,automatic,brief,voice,narrate,useAI,visualStep});
}
// Recovery joins after script approval, speech synthesis and timing. No provider
// credentials or upload settings are needed to reopen a saved storyboard.
async function buildStoryboard({e,dir,style,guide,topic,art,record,creative,automatic=false,brief,voice,narrate,useAI,visualStep,resume}){
 const {format}=e,filePath=path.join(dir,'episode.json');
 const completed=resume?.meta.completed??0,stage=resume?.meta.stage??'visuals';
 const recoverable=!!brief&&!automatic;
 const saveBoard=(phase='visuals',cues)=>write(dir+'/storyboard.json',recoverable?
  snapshot(e,{style,guide,topic,art},phase,cues):e);
 if(recoverable&&!resume)saveBoard();
 const illustrate=()=>task(visualStep,creative?'Planning original animation':useAI?'Drawing original shot artwork':'Preparing scene graphics',async()=>{
   if(!useAI)return 'Illustration and charts loaded';
   if(creative){
    e.artDirection=art.direction;
    const planFile=dir+'/sequence-plan.json';
    const planner=sequencePlanner({
     saved:resume&&fs.existsSync(planFile)?json(planFile):null,
     save:recoverable?plans=>write(planFile,plans):undefined
    });
    for(const [index,s] of e.scenes.entries()){
     if(index<completed)continue;
     const progress=note=>event(step.animation,'working','Shot '+(index+1)+'/'+e.scenes.length+' · '+note);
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
        edits=>{
         const note=edits.direction?clean(edits.direction,1800):'';
         if(note||rejected)direction=topic+'\nRepair: '+err.message+'\n'+note;
        });
       chat.stage('animation',index+1);
      }
     }
     state.episode=structuredClone(e);
     saveBoard();
    }
    chat.stage('locked');
    return e.scenes.length+' original programs · visual review passed';
   }
   const all=e.scenes.map(s=>s.narration);
   for(const [part,{offset,count}] of batches(all.length,style==='hd-2d'?5:3).entries()){
    if(offset+count<=completed)continue;
    event(step.illustration,'working',engines(style)+' · staging shots '+(offset+1)+'–'+(offset+count)+' of '+all.length);
    const context={format,story:e.story,seconds:e.scenes.slice(offset,offset+count).map(s=>s.durationSec),firstShot:offset+1,previous:offset?e.scenes[offset-1].film.beat:null,shots:all.slice(offset,offset+count)};
    chat.stage('animation',offset+1);
    for(;;){
    const frames=await agent(step.illustration,dir,filmPrompt(style,guide,art,context)+chat.visualNotes(),count,part);
    check(frames.shots.length===count,'Shot count differs from narration');
   for(const [i,s] of e.scenes.entries()){
     if(i<offset||i>=offset+count)continue;
     attachShot(s,frames.shots[i-offset],i,style,art,verifyArt);
   }
   if(chat.completeVisual(e.scenes[offset]))break;
   }
   state.episode=structuredClone(e);
   if(recoverable)saveBoard();
   }
   chat.stage('locked');
   return e.scenes.length+' animated shots · '+engines(style);
 });
 if(automatic){
   if(brief)await illustrate();
   else if(creative){await narrate();await illustrate()}
   else await pair(illustrate(),narrate());
 }else if(stage==='visuals'){
   if(completed<e.scenes.length)await illustrate();
   let focusIndex=0;
   for(;;){
    event(visualStep,'done','Waiting for storyboard approval');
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
    const progress=note=>event(step.animation,'working','Shot '+(focusIndex+1)+' · '+note);
    try{
     await programShot({e,...rewrite,style,guide,art,progress});
     scene.art.title=prior.art.title;scene.art.focus=prior.art.focus;
     state.rewriteError='';
    }catch(err){
     if(state.status==='cancelled')throw err;
     e.scenes[focusIndex]=prior;
     state.rewriteError='Kept the previous shot. '+err.message;
    }
    state.episode=structuredClone(e);saveBoard();
   }
   delete state.rewriteError;
   state.episode=structuredClone(e);
   write(filePath,e);
   event(visualStep,'done','Storyboard approved');
   if(!brief)await narrate();
   if(recoverable)saveBoard('sound');
 }
 if(!['mix','finish'].includes(stage)&&(creative||e.scenes.some(s=>s.motionCode))){
  await task(step.animation,'Checking animation timing',async()=>{
   await retimeMotion(e,input=>compileMotion(input,children,reviewSession),note=>event(step.animation,'working',note));
   return 'Animation timing matched';
  });
 }
 if(!brief)e.duration=e.scenes.reduce((total,s)=>total+Math.max(15,Math.round(s.durationSec*e.fps)),0)/e.fps;
 if(stage==='finish')event(step.sound,'done','Restored saved mix');
 else if(stage!=='mix'&&(!automatic||state.series)&&!postReady())event(step.sound,'skipped','Optional sound tools missing · keeping existing audio');
 else await task(step.sound,'Earshot · scoring the storyboard',async()=>{
   const progress=note=>event(step.sound,'working',note);
   const ask=useAI?creativeAgent(studioAsk,path.join(dir,'sound'),()=>progress('Choosing effects and sync points')):null;
   const cues=resume?.cues??await design(e,style,ask,progress,requests=>{
    if(requests.some(Boolean))progress('Earshot · synthesizing scene-specific effects');
    return generateEffects(command,requests);
   });
   const mix={levels:cues.map(c=>c.volume)};
   if(!automatic&&cues.length){
    if(recoverable)saveBoard('mix',cues);
    progress('Waiting for sound approval');
    await gates.pause(state,'sound',{cues},edits=>applyMix(e,cues,edits));
   }else applyMix(e,cues,mix);
   state.episode=structuredClone(e);
   return e.scenes.reduce((n,s)=>n+(s.sfx?.length||0),0)+' cues · voice-aware mix';
 });
 if(recoverable)saveBoard('finish');
 event(step.edit,'working','yt-edit · checking narration timing');
 try{
  record.edit=await pacing(e);
  record.timing=record.edit?record.edit.cuts.length+' possible trims':'No timed speech · add subtitles in Skills';
 }catch{record.timing='Audio timing unavailable · add subtitles in Skills'}
 event(step.edit,'working','yt-edit · '+record.timing);
 write(dir+'/skills.json',record);
 if(automatic&&e.kind==='short')check(e.scenes.reduce((n,s)=>n+Math.round(s.durationSec*e.fps),0)<=180*e.fps,'Narration exceeds 3 minutes. Shorten the script before publishing.');
 state.episode=e;write(filePath,e);
 return finish(e,format,dir,automatic);
}
async function finish(e,format,dir,exportVideo){
 const movie='out/'+e.id+'-'+format+'.mp4';
 await task(step.edit,exportVideo?'Rendering in Remotion':'Building the timeline',async()=>{
   verifyStoryCut(e);
   if(['creative','spatial'].includes(e.animation))for(const s of e.scenes){
    const motion=s.motionCode;
    if(e.animation==='spatial')check(motion?.spatial&&(!motion.speakers||!s.audioFile||e.speechMode==='off'||s.lipSync?.file===s.audioFile),'Check 3D animation and voice timing in '+s.chapter);
    check(motion&&/^[a-f0-9]{64}$/.test(motion.hash)&&motion.frames===Math.max(15,Math.round(s.durationSec*e.fps))&&fs.existsSync('public/motion/'+motion.hash+'.json.gz'),'Missing animation or timing mismatch in '+s.chapter);
   }
   if(!exportVideo)return 'Interactive cut ready';
   await command('python',['-u','scripts/render_episode.py',dir+'/episode.json','--format',format,'--reuse'],'',line=>{
    if(/^\[(render|concat|master)\]/.test(line))event(step.edit,'working',line);
    else if(/^Rendered\s+\d+\/\d+/.test(line))state.agents[step.edit].note=line.split(',')[0];
   });
   return 'MP4 assembled';
 });
 await task(step.quality,'Checking timing and media',async()=>{
   verify(e);
   if(!exportVideo)return 'Timing checked · review the script';
   const info=JSON.parse(await command('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,width,height,avg_frame_rate','-of','json',movie]));
   verifyMovie(e,format,info);
   event(step.quality,'working',e.quality+'p · '+e.fps+' fps verified');
   if(e.bgmFile||e.scenes.some(s=>s.audioFile||s.sfx?.length))check(info.streams.some(s=>s.codec_type==='audio'),'Audio missing');
   const report='out/'+e.id+'/'+format+'/continuity.json';
   state.glitches=fs.existsSync(report)?json(report).issues:undefined;
   if(state.glitches?.length)event(step.quality,'working','Check '+state.glitches.length+' possible one-frame changes');
   state.movie='/'+movie;
   return 'Duration and tracks verified';
 });
 if(!exportVideo)event(step.critic,'skipped','Runs on the exported MP4');
 else if(!postReady()&&state.mode!=='auto')event(step.critic,'skipped','Optional critic unavailable');
 else await reviewExport(e,dir,movie,true);
 const meta={...(e.explainer?{explainer:e.explainer}:{}),...(state.usage?{usage:state.usage}:{}),...fs.existsSync(dir+'/result.json')?json(dir+'/result.json'):{},critic:state.critic,id:e.id,animation:e.animation,kind:e.kind,duration:e.duration,fps:e.fps,quality:e.quality,title:e.title,time:Date.now(),style:state.style,format,glitches:state.glitches,movie:state.movie,topic:state.topic,mode:state.mode};
 write(dir+'/result.json',meta);
 if(exportVideo)metrics.exported(e.id);
}
async function reviewExport(e,dir,movie,repair=false){
 await task(step.critic,'Reviewing the exported cut',async()=>{
   const progress=note=>event(step.critic,'working',note);
   const hasAudio=!!(await command('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',movie])).trim();
   const ask=(state.mode==='auto'||!repair||studioSetting('AI_REVIEW')==='1')&&config().agentReady?creativeAgent(studioAsk,path.join(dir,'critic'),()=>progress('AI · reviewing sampled frames')):null;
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
 const progress=note=>{state.phase=note;state.logs.unshift({i:step.critic,note,time:Date.now(),source:'Autopilot'})};
 const beforeUpload=()=>allowUpload(state,gates,guard,progress);
 const published=await automate(settings,{
  dir,guard,progress,history,styles:['original',...catalogue.map(s=>s.slug),...references.list().map(s=>s.slug)],
  authenticate:async()=>{
   check((await voiceList(!settings.voice.startsWith('tts-'))).some(v=>v.id===settings.voice),'Voice no longer available.');
   for(const dest of chooseDestinations(settings.destinations,account().destinations,settings.instagramNow)){
    guard();
    if(dest.provider==='zernio')await zernio.authorize(dest);
    else await (dest.platform==='youtube'?tokenFor(dest.id):instagramToken(dest.id));
   }
  },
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
 const resume=!item&&body.action==='resume-production'?unfinished.open(body.id):null;
 const recovered=!item&&body.action==='recover-draft'?reviewedDraft(output,body):null;
 if(recovered)body=recovered.options;
 const auto=body.action==='autopilot'?autoSettings(body,account().destinations,config()):null;
 if(resume){
   const {meta,episode}=resume;
   check(!meta.issue,meta.issue);
   check(meta.time===body.time,'Saved progress changed. Reopen this video from History.');
   verify(episode);
   if(!resume.guide){
    check(meta.style==='original'||styles.has(meta.style),'Restore the original style before continuing.');
    resume.guide=meta.style==='original'?resume.art.direction:styleGuide(meta.style);
   }
   state={...pausedProduction(resume),status:'running'};
   delete state.checkpoint;
 }else if(auto){
   check(!auto.style||auto.style==='original'||styles.has(auto.style),'Unknown style');
   const id=randomUUID();
   fs.mkdirSync(output+'/'+id);
   state={id,agents:blank(),logs:[],episode:null,style:'original',format:auto.format,status:'running',mode:'auto',target:auto.channelName,privacy:auto.privacy};
 }else
 if(body.action==='critique'){
   const saved=history().find(r=>r.id===body.id);
   check(saved&&saved.movie==='/out/'+saved.id+'-'+saved.format+'.mp4'&&['16x9','9x16'].includes(saved.format)&&fs.existsSync(saved.movie.slice(1)),'Choose an exported cut.');
   state={...saved,mode:'manual',episode:json(output+'/'+saved.id+'/episode.json'),status:'running',logs:[],agents:blank('skipped','Existing export')};
 }else if(body.action==='export'){
   const saved=history().find(r=>r.id===body.id);
   check(saved&&!saved.movie,'Choose a saved preview without a finished MP4');
   if(state.id!==saved.id||state.status!=='done'){
     state={...saved,episode:json(output+'/'+saved.id+'/episode.json'),status:'done',logs:[],agents:blank('skipped','Restored from preview')};
   }
   check(state.status==='done'&&!state.movie,'Build a preview first');
   if(body.renderMode!==undefined&&state.episode.scenes.some(s=>s.motionCode)){
    check(typeof body.renderMode==='string','Select motion quality');
    sampleCount(body.renderMode);
    const next={...state.episode,renderMode:body.renderMode};
    write(output+'/'+saved.id+'/episode.json',next);
    state.episode=next;
   }
   state.status='running';resetExportSteps(state.agents);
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
  active.logs.unshift({i:step.script,source:'Live chat',time:Date.now(),note});active.logs.length=Math.min(active.logs.length,80);
 });
 if(resume)active.live.topic=resume.topic;
 if(resume||['export','critique'].includes(body.action))chat.stage('locked');
 const job=resume?buildStoryboard({e:structuredClone(resume.episode),dir,style:resume.meta.style,guide:resume.guide,
  topic:resume.topic,art:resume.art,record:resume.record,creative:resume.creative,brief:resume.topic,useAI:true,
  visualStep:resume.creative?step.animation:step.illustration,resume}):
  auto?withUsage({agent:'Researcher',jobId:active.id},()=>fly(auto,dir)):body.action==='critique'?reviewExport(state.episode,dir,state.movie.slice(1)):body.action==='export'?finish(state.episode,state.format,dir,true):produce(body,dir,!!item,recovered);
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
const host='127.0.0.1',port=Number(studioSetting('PORT')||3917),addr=host+':'+port;
const mime={'.glb':'model/gltf-binary','.webp':'image/webp','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.woff2':'font/woff2','.mp4':'video/mp4','.wav':'audio/wav','.mp3':'audio/mpeg','.png':'image/png','.json':'application/json'};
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
let writes=0;
const updates=updateService({
 port,
 idle:()=>{
  if(busy||writes||children.size||providerBusy()||state.status==='running')return false;
  const tasks=overview(),channels=account();
  return !tasks.working&&!tasks.publishing&&!channels.waiting&&!channels.meta?.waiting;
 },
 shutdown:()=>{
  server.close();
  setTimeout(()=>process.exit(0),300);
 }
});
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');
 const reply=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))};
 try{
  if(req.method==='GET'&&req.headers.host==='localhost:3917'&&req.url.split('?')[0]===metaCallback){
   res.setHeader('Content-Type','text/plain; charset=utf-8');
   res.setHeader('Referrer-Policy','no-referrer');
   return res.end(await finishMeta(new URL(req.url,'http://localhost:3917').searchParams)+'. Return to Sun Studio.');
  }
  check(req.headers.host===addr&&(!req.headers.origin||req.headers.origin==='http://'+addr),'Local access only');
  const {pathname:u,search}=new URL(req.url,'http://'+addr);
  if(u==='/ready')return reply({app:'sun-studio',ready:true,editor:'studio',version:updates.current,pid:process.pid});
  if(req.method==='POST'){
   check(req.headers['x-paisa']==='desk','Use the studio');
   if(u!=='/updates'){
    check(!updates.locked(),'Studio is installing an update. Wait for the restart.');
    writes++;
    res.once('close',()=>writes--);
   }
   if(u==='/style-maker/file'){
    const controller=new AbortController();
    res.once('close',()=>controller.abort());
    const opts=new URLSearchParams(search);
    return reply(await references.inspect({stream:req,ignore:opts.get('ignore')==='1',smart:opts.get('smart')==='1',ask:styleAsk,signal:controller.signal}));
   }
   let data='';req.setEncoding('utf8');for await(const part of req){data+=part;check(data.length<(u==='/recording'?24*1024*1024:(u==='/approve'||u==='/live')?1500000:(u==='/skills'||u==='/series')?250000:32000),'Request too large')}
   const body=JSON.parse(data);
   if(u==='/updates')return reply(await updates.handle(body));
   if(u==='/analytics'){
    if(body.op==='status')return reply(metrics.status());
    if(body.op==='activity'){void metrics.activity();return reply({ok:true})}
    check(body.op==='consent'&&typeof body.enabled==='boolean','Choose whether to share usage.');
    return reply(metrics.consent(body.enabled,body.origin));
   }
   if(u==='/style-maker/link'){
    const controller=new AbortController();
    res.once('close',()=>controller.abort());
    return reply(await references.inspect({link:body.link,ignore:body.ignore===true,smart:body.smart===true,ask:styleAsk,signal:controller.signal}));
   }
   if(u==='/style-maker/save'){
    const item=references.save(body);
    styles.set(item.slug,item);
    return reply(item);
   }
   if(u==='/style-maker/archive'){
    references.hide(body.slug);
    return reply({ok:true});
   }
   if(u==='/recording'){
    check(!busy&&typeof body.data==='string'&&body.data.length>0&&body.data.length%4===0,'Choose a recording after the current job.');
    const id=randomUUID();
    fs.mkdirSync('public/audio/recordings',{recursive:true});
    await command('python',['scripts/import_voice.py',id],Buffer.from(body.data,'base64'));
    return reply({id});
   }
   if(u==='/live'){
    check(chat&&busy&&state.id===body.id&&state.status==='running','This production is no longer accepting messages.');
    if(body.kind==='ask')return reply(await withUsage({agent:body.role,jobId:state.id,light:true},()=>chat.question(body)));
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
    const result=await withUsage({agent:body.role||'Director',jobId:body.id},()=>revise(body));
    if(result.result&&!busy)state={...result.result,episode:result.episode,status:'done',logs:[],agents:blank('skipped','Saved version')};
    return reply(result);
   }
   if(u==='/provider'){
    if(body.op==='status')return reply({...providerStatus(),usage:usageFor(body.jobId)});
    if(body.op==='test')return reply(await testProvider(body));
    check(body.op==='save'&&!busy&&!overview().working&&!overview().publishing,'Wait for the active production, research or upload.');
    return reply({...selectProvider(body),usage:usageFor(body.jobId)});
   }
   if(u==='/skills')return reply(await withUsage({agent:'Skills',jobId:body.id,light:['comment','plan'].includes(body.op)},()=>workbench(body,history())));
   if(u.startsWith('/yt/')){
    if(busy&&state.mode==='auto')check(!u.startsWith('/yt/zernio-'),'Stop Autopilot before changing Zernio settings.');
    if(busy&&state.mode==='auto')check(!['/yt/publish','/yt/save','/yt/package','/yt/connect','/yt/setup-app','/yt/connect-meta','/yt/import-meta','/yt/disconnect','/yt/scan','/yt/pitch-sources','/yt/configure','/yt/track-channel','/yt/refresh-channels'].includes(u),'Stop Autopilot before starting another action.');
    if(u==='/yt/configure')body.style=researchStyle(body.style?.slug,styles,styleGuide);
    if(busy&&state.mode==='auto')check(u!=='/yt/reel-caption','Stop Autopilot before preparing a Reel.');
    return reply(await withUsage({agent:['/yt/package','/yt/publish','/yt/reel-caption'].includes(u)?'Publisher':'Researcher',jobId:body.id},()=>handle(u.slice(4),body)));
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
  if(u==='/init')return reply({catalogue:[...references.list(),...catalogue],episodes,templates,config:config(),history:history(),unfinished:unfinished.list(),state});
  if(u.startsWith('/unfinished/'))return reply(pausedProduction(unfinished.open(u.slice('/unfinished/'.length))));
  if(/^\/cinema\/[a-z0-9-]+\.png$/.test(u))return sendFile(req,res,'public'+u);
  if(u==='/foley/arc55.wav')return sendFile(req,res,'public'+u);
  if(/^\/models\/[a-f0-9]{64}\.glb$/.test(u))return sendFile(req,res,'public'+u);
  if(/^\/motion\/[a-f0-9]{64}(?:\.json\.gz|-loop\.mp4|(?:-(?:hero|review))?\.png)$/.test(u))return sendFile(req,res,'public'+u);
  if(u==='/presenter-short.mp4')return sendFile(req,res,'out/host-test-9x16.mp4');
  if(u==='/spatial-demo.mp4')return sendFile(req,res,'out/motion-3d-16x9.mp4');
  if(u==='/creative-demo.mp4')return sendFile(req,res,'out/creative-demo-16x9.mp4');
  if(u==='/market-preview.mp4')return sendFile(req,res,'out/market-preview-16x9.mp4');
  if(u==='/status')return reply(state);
  if(u==='/agents')return reply(overview());
  if(/^\/out\/desk\/[a-f0-9-]{36}\/critic\/sheet\.jpg$/.test(u))return sendFile(req,res,u.slice(1));
  if(/^\/out\/desk\/[a-f0-9-]{36}\/cover\.jpg$/.test(u))return sendFile(req,res,u.slice(1));
  if(u.startsWith('/episode/')&&episodes.includes(u.slice(9)))return reply(loadEpisode(u.slice(9)));
  if(u.startsWith('/poster/')&&references.lookup(u.slice(8))){
   res.setHeader('Content-Type','image/jpeg');return res.end(references.picture(u.slice(8)));
  }
  if(/^\/poster\/[a-z0-9-]+$/.test(u)&&styles.has(u.slice(8)))return sendFile(req,res,stylePoster(u.slice(8)));
  if(/^\/out\/([a-f0-9-]{36}-(16x9|9x16)\.mp4|desk\/[a-f0-9-]{36}\/episode\.json)$/.test(u))return sendFile(req,res,u.slice(1));
  if(/^\/(audio|sfx|assets)\/[a-zA-Z0-9_./-]+\.(wav|mp3|png|jpg)$/.test(u)&&!u.includes('..'))return sendFile(req,res,'public'+u);
  if(portraits.has(u))return sendFile(req,res,'studio'+u);
  if(u==='/sun.svg'||u==='/sunny.svg'){mime['.svg']='image/svg+xml';return sendFile(req,res,'studio/sun.svg')}
  if(u==='/pump.svg'){mime['.svg']='image/svg+xml';return sendFile(req,res,'studio/pump.svg')}
  if(u==='/advanced'||u==='/advanced/'){
   res.writeHead(302,{Location:'/'+search});
   return res.end();
  }
  if(u==='/')return sendFile(req,res,'studio/index.html');
  if(u==='/app.js'||u==='/app.css'||/^\/[\w-]+\.woff2$/.test(u))return sendFile(req,res,'studio/dist'+u);
  res.writeHead(404);res.end();
 }catch(e){res.statusCode=400;reply({error:e.code==='ENOENT'?'Missing file or program':e.message})}
}).listen(port,host,()=>{console.log('Sun Studio http://'+addr+' · '+catalogue.length+' Lemo styles');schedule(updates.locked)});
