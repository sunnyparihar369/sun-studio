import {chooseDestinations} from './destinations.mjs';
import {randomUUID} from 'node:crypto';
import {specification} from './spec.mjs';
import {directionIssue} from './art-direction.mjs';
import {actions,cameras,sets,lights} from './film.mjs';
import {editorialGuide} from './skills.mjs';
import {check,think,object,str,report,scan,save} from './research.mjs';

const short=(v,n)=>typeof v==='string' && v.trim().length>0 && v.length<=n;

export function manualSource({source,brief='',hook='',file},episodes){
 if(source==='template'){
  check(episodes.includes(file)&&!brief&&!hook,'Choose a template without a separate brief.');
  return {file,brief:'',hook:''};
 }
 check((source==='scratch'||source==='research')&&!file,'Select how to start your video.');
 check(short(brief,4500),'Enter a topic or choose a Researcher suggestion.');
 check(typeof hook==='string'&&hook.length<=350,'Hook too long');
 return {file:undefined,brief:brief.trim(),hook:hook.trim()};
}

export function approvals(){
 let pending;
 return {
  pause(state,stage,details,apply){
   check(!pending&&state.status==='running','The production has stopped.');
   return new Promise((resolve,reject)=>{
    const token=randomUUID();
    state.review={token,stage,...details};
    pending={state,token,resolve,reject,apply};
   });
  },
  approve({id,token,edits}){
   check(pending&&pending.state.id===id&&pending.token===token&&pending.state.status==='running','Review expired. Refresh the studio.');
   pending.apply(edits);
   delete pending.state.review;
   pending.resolve();pending=null;
  },
  stop(){
   if(!pending)return;
   delete pending.state.review;
   pending.reject(Error('Review cancelled'));pending=null;
  }
 };
}

export async function allowUpload(state,gates,guard,progress){
 guard();
 if(state.hold){
  progress('Paused before upload · choose Resume or Take over');
  await gates.pause(state,'delivery',{},v=>{
   check(['resume','manual'].includes(v?.decision),'Choose Resume or Take over.');
   state.takeover=v.decision==='manual';
   state.hold=false;
  });
  guard();
  if(state.takeover)return false;
 }
 state.uploading=true;
 return true;
}
export function copyForReview(e){
 return e.scenes.map(s=>({caption:s.narration||'',spoken:s.speechText||s.narration||''}));
}
export function applyScript(e,art,changes,voice){
 check(short(changes?.title,100)&&changes?.lines?.length===e.scenes.length,'Enter a title and review every scene.');
 if(art){
  const issue=directionIssue(changes.direction);
  check(!issue,issue);
 }
 const next=e.scenes.map((s,i)=>{
  const {caption,spoken}=changes.lines[i];
  check(short(caption,750)&&(!voice||short(spoken,900)),'Check the text for scene '+(i+1));
  const cut={...s,narration:caption.trim(),speechText:(spoken||caption).trim()};
  if(cut.narration!==s.narration||cut.speechText!==(s.speechText||s.narration)){
   check(!s.audioFile||voice,'Choose a voice to replace existing speech, or keep the original narration.');
   delete cut.captions;
  }
  return cut;
 });
 e.title=changes.title.trim();e.scenes=next;
 if(art)art.direction=changes.direction.trim();
}
export function applyVisuals(e,changes){
 check(Array.isArray(changes?.labels)&&changes.labels.length===e.scenes.length,'Review all visuals.');
 e.scenes=e.scenes.map((s,i)=>{
  if(!s.art)return s;
  const {title,focus}=changes.labels[i];
  check(short(title,45)&&short(focus,30),'Enter both labels for scene '+(i+1));
  const film=s.film&&{...s.film};
  if(film&&!s.motionCode)for(const [key,options] of Object.entries({camera:cameras,light:lights,set:sets,action:actions})){
   const next=changes.labels[i][key];
   check(options.includes(next),'Check shot '+(i+1)+' '+key);
   film[key]=next;
  }
  return {...s,...film?{film}:{},art:{...s.art,title,focus}};
 });
}

export function autoSettings(body,channel,capabilities){
 check(body.action==='autopilot'&&body.startOne===true,'Start a single Autopilot run from the mode settings.');
 const available=Array.isArray(channel)?channel:channel?.id?[{...channel,platform:'youtube',key:'youtube:'+channel.id}]:[];
 const targets=chooseDestinations(body.destinations??['youtube:'+body.channelId],available,body.instagramNow);
 const youtube=targets.find(t=>t.platform==='youtube');
 if(targets.some(t=>t.platform==='instagram'))check(specification(body).duration<=900,'Choose 15 minutes or less for Instagram Reels.');
 check(capabilities.agentReady??capabilities.codex,'Select an installed provider in Agent settings.');
 check(capabilities.voiceProfiles?.some(v=>v.id===body.voice)||(capabilities.sarvam&&/^svc-[a-z0-9-]+$/i.test(body.voice||'')),'Load an active voice first.');
 check(['16x9','9x16'].includes(body.format),'Choose a format.');
 check(['public','unlisted','private'].includes(body.privacy),'Choose visibility.');
 if(youtube)check([body.kids,body.synthetic].every(a=>['yes','no'].includes(a)),'Select audience and disclosure settings.');
 return Object.freeze({channelId:youtube?.id,channelName:targets.map(t=>t.name).join(', '),destinations:targets.map(t=>t.key),instagramNow:body.instagramNow===true,privacy:youtube?body.privacy:'public',...specification(body),style:body.style||'',
  voice:body.voice,kids:body.kids,synthetic:body.synthetic});
}

export async function choosePitch(r,previous,styles,decide=think,spec={}){
 const used=new Set(previous.map(x=>x.topic?.trim().toLowerCase()).filter(Boolean));
 const candidates=r.ideas.filter(x=>short(x.topic,200)&&short(x.hook,400)&&x.ids?.length&&!used.has(x.topic.trim().toLowerCase()));
 check(candidates.length,'No unused research pitches with sources. Run a fresh scan.');
 const choices=candidates.map((x,i)=>({index:i,topic:x.topic,hook:x.hook,reason:x.reason,verify:x.verify,pattern:x.pattern,visual:x.visual,mode:x.mode,
  evidence:r.videos.filter(v=>x.ids.includes(v.id)).map(({title,avg,recent,seconds,opening,baseline})=>({title,avg,recent,seconds,opening,baseline}))}));
 const result=await decide(object({index:{type:'integer',minimum:0,maximum:choices.length-1},style:{type:'string',enum:styles},reason:str}),
  editorialGuide('plan','viral')+'Choose a story with a provable ending in '+spec.duration+' seconds for this '+spec.kind+'. Prefer a single reveal for Shorts or successive linked discoveries for long form. Weigh baseline.multiple relative to the recent median for similar-length uploads when present. Select ONE original pitch in the creator’s niche and a matching animation style. For inspired ideas, the source supports a storytelling pattern only. New claims need independent verification. Fiction needs a clear premise and payoff. Compare relevant YouTube evidence, freshness and visual clarity. Recent means views/hour since last observation and avg means lifetime average. Do not infer retention. Avoid repetition, unsupported news claims or advice. Return a concise rationale. Past topics: '+JSON.stringify([...used].slice(0,30))+' Candidates: '+JSON.stringify(choices));
 const selected=candidates[result.index];
 check(selected&&styles.includes(result.style),'Invalid selection from director.');
 return {topic:selected.topic,hook:selected.hook,reason:result.reason,style:result.style,ids:selected.ids,
  brief:[selected.topic,selected.visual?'Opening shot · '+selected.visual:'','Research rationale (lead only): '+selected.reason,'Evidence gaps: '+selected.verify,
    'Treat popularity as a creative signal only. Verify factual claims, label hypothetical examples and keep fictional rules consistent. Avoid advice and unverified financial claims.'].join('\n')};
}

export async function automate(settings,ctx,{getReport=report,refresh=scan,decide=think}={}){
 const {guard,progress,authenticate,history,styles,build,deliver,dir}=ctx;
 const step=note=>{guard();progress(note)};
 step('Checking channel and voice');
 await authenticate(settings);
 step('Reading Researcher pitches');
 const {report:r,settings:prefs,work}=getReport();
 check(!work,'Researcher is scanning. Start once the scan finishes.');
 const current=(!r||r.needsRefresh||r.query!==prefs.query||Date.now()-r.time>=86400000)?await refresh():r;
 step('yt-plan · yt-viral · choosing the topic, hook and animation style');
 const plan=await choosePitch(current,history(),settings.style?[settings.style]:styles,decide,settings);
 step(plan.topic);
 save(dir+'/plan.json',{...plan,skills:['yt-plan','yt-viral'],settings,researchTime:current.time});
 const outcome=await build(plan);
 if(outcome?.blocked){step('Video Critic flagged this cut. Review it before uploading.');return false}
 step('Preparing the YouTube package');
 const published=await deliver(plan,step);
 if(published)save(dir+'/delivery.json',published);
 return published;
}
