import React,{useEffect,useState} from 'react';
import {ShotReview} from './ShotReview';
import {directionIssue,directionLimit} from './art-direction.mjs';
import {Check,ChevronRight,LoaderCircle,Play,Radar,Sparkles,X,ShieldCheck} from 'lucide-react';
import './mode.css';
import {Destinations,InstagramConsent} from './targets';
import {VideoSettings,validSpec} from './settings';
import {Player} from '@remotion/player';
import {EpisodeVideo} from '../src/compositions/EpisodeVideo';
import {actions,cameras,sets,lights,engines} from './film.mjs';

export function Launch({api,output,catalogue,style,start,close,connect}){
 const [state,set]=useState(),[error,warn]=useState(''),[busy,wait]=useState(false);
 const [settings,edit]=useState({...output,style,destinations:[],instagramNow:false,privacy:'public',voice:'',kids:'',synthetic:''});
 function field(k){return {value:settings[k],onChange:e=>edit({...settings,[k]:e.target.value})}}
 async function refresh(){
  wait(true);warn('');
  try{
   const [a,r,init]=await Promise.all([api('/yt/account',{}),api('/yt/research',{}),api('/init')]);
   let voices=[];
   try{voices=await api('/voices',{})}catch(err){warn(err.message)}
   edit(o=>({...o,voice:voices.find(v=>v.id===o.voice)?.id||voices.find(v=>v.selected)?.id||voices[0]?.id||''}));
   set({accounts:a.destinations,voices,count:r.report?.ideas?.length||0,work:r.work,agentReady:init.config.agentReady,provider:init.config.provider,key:r.key,sarvam:init.config.sarvam,query:r.settings.query});
  }catch(err){warn(err.message)}finally{wait(false)}
 }
 useEffect(()=>{refresh()},[]);
 const keys=settings.destinations,yt=keys.some(k=>k.startsWith('youtube:')),ig=keys.some(k=>k.startsWith('instagram:'));
 const ready=validSpec(settings)&&(!ig||settings.duration<=900)&&keys.length&&keys.every(k=>state?.accounts.some(t=>t.key===k))&&state.agentReady&&state.key&&settings.voice&&(!yt||settings.kids&&settings.synthetic)&&(!ig||settings.instagramNow)&&!state.work&&!busy;
 return <div className="shade"><div className="modal agency mode" role="dialog" aria-label="Autopilot setup">
 <div className="bar"><b><Sparkles/> Autopilot</b><button onClick={close} title="Close"><X/></button></div>
 <h2>One video, start to finish</h2>
 <p>The team picks an idea and hook, plans and animates the shots, records the voiceover, renders the MP4 and chooses the title, thumbnail and metadata.</p>
 <section className="queue"><div><Radar/><strong>Researcher</strong><small>{state?.work||((state?.count||0)+' pitches')}</small></div>
 <p>{state?.query}</p></section>
 <Destinations accounts={state?.accounts} keys={keys} change={destinations=>edit(s=>({...s,destinations,instagramNow:false}))} disabled={busy}/>
 <button className="outline" onClick={connect}>Manage channels</button>
 {ig&&<InstagramConsent checked={settings.instagramNow} change={v=>edit({...settings,instagramNow:v})} disabled={busy}/>}
 <VideoSettings value={settings} onChange={fields=>edit(v=>({...v,...fields}))}/>
 {ig&&settings.duration>900&&<p className="error">Choose 15 minutes or less for Instagram Reels.</p>}
 <div className="pair"><label>Visual style<select {...field('style')}><option value="">Director chooses</option>{catalogue.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
 {yt&&<label>YouTube release<select {...field('privacy')}><option value="public">Public on completion</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label>}</div>
 <label>Narration voice<select {...field('voice')}><option value="">Choose a voice</option>{state?.voices.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
 {state&&!state.voices.length&&<p className="notice">Add a voice in New video under Narration, then refresh here.</p>}
 {state&&(!state.key||!state.agentReady)&&<p className="error">Check the YouTube search key and selected AI provider.</p>}
 {yt&&<div className="pair"><label>Made for kids?<select {...field('kids')}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label>
 <label>Realistic altered or synthetic content?<select {...field('synthetic')}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label></div>}
 <p className="notice">One run without further approvals. {yt&&'YouTube visibility · '+settings.privacy+'. '}{ig&&'Instagram Reels go public immediately. '}Uses {state?.provider||'the selected CLI'}, your speech provider and YouTube quota. Fresh research may use Gemini. Critical findings stop publication.</p>
 {error&&<p className="error">{error}</p>}
 <div className="footer"><button disabled={busy} onClick={refresh}>{busy?<LoaderCircle className="spin"/>:'Refresh'}</button>
 <button className="primary" disabled={!ready} onClick={async()=>{
  wait(true);try{await start({...settings,action:'autopilot',startOne:true})}catch(e){warn(e.message);wait(false)}
 }}><Play/> {ig||settings.privacy==='public'?'Run & publish publicly':'Run & upload '+settings.privacy}</button></div>
 </div></div>
}

function Storyboard({job,edits,update,rewrite,saving}){
 const [index,select]=useState(job.review.focusIndex||0);
 const [notes,describe]=useState({});
 const e=job.episode,s=e.scenes[index],label=edits.labels[index],vertical=job.format==='9x16';
 const shot=React.useMemo(()=>({episode:{...e,scenes:[{...s,art:{...s.art,title:label.title,focus:label.focus},
  film:{...s.film,camera:label.camera,action:label.action,set:label.set,light:label.light}}]}}),[e,s,label]);
 return <>
 <div className="row"><button disabled={!index} onClick={()=>select(index-1)}>Previous</button>
 <select aria-label="Preview shot" value={index} onChange={ev=>select(Number(ev.target.value))}>{e.scenes.map((scene,i)=><option key={scene.id} value={i}>{i+1} · {scene.chapter}</option>)}</select>
 <button disabled={index===e.scenes.length-1} onClick={()=>select(index+1)}>Next</button></div>
 <div style={{background:'#090b11',marginTop:10,borderRadius:9,overflow:'hidden'}}>
 <Player key={s.id} component={EpisodeVideo} inputProps={shot} compositionWidth={vertical?1080:1920} compositionHeight={vertical?1920:1080} durationInFrames={Math.max(15,Math.round(s.durationSec*e.fps))} fps={e.fps} controls loop autoPlay initiallyMuted style={{width:vertical?'min(175px,100%)':'100%',margin:'auto'}}/>
 </div>
 <p><strong>{s.motionCode?.spatial?'3D animation':s.motionCode?'Creative Animator':engines(s.style)} · {s.durationSec.toFixed(1)}s</strong> · {s.film.beat}</p>
 <p>{s.narration}</p>
 {s.motionCode?.spatial&&<p className="mint">{!s.motionCode.speakers?'Off-screen narration':s.lipSync?s.lipSync.cues.length+' timed mouth cues':job.review.voice?'Lip-sync follows storyboard approval and recording.':'No recorded voice. Mouth at rest.'}</p>}
 {s.motionCode&&<details><summary>Visual review · {s.motionCode.frames} frames · attempt {s.motionCode.attempt}</summary>
 <ShotReview motion={s.motionCode} showSheet/>
 <details><summary>Animation code</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:220,overflow:'auto'}}>{s.motionCode.code}</pre></details></details>}
 {s.motionCode&&<><label>Direct this shot<textarea style={{height:56}} aria-label="Direct this shot" rows={2} maxLength={1800} value={notes[index]||''} placeholder="Follow the truck, then pull back as the street lights turn on." onChange={ev=>describe({...notes,[index]:ev.target.value})}/></label>
 <button className="outline" type="button" disabled={saving||!notes[index]?.trim()} onClick={()=>rewrite({index,direction:notes[index].trim()})}>Rewrite shot {index+1} &amp; review again</button>
 {job.rewriteError&&<p className="error">{job.rewriteError}</p>}</>}
 <div className="pair">{Object.entries(s.motionCode?{}:s.style==='hd-2d'?{set:sets,camera:cameras,light:lights,action:actions}:{camera:cameras,action:actions}).map(([k,values])=><label key={k}>{k[0].toUpperCase()+k.slice(1)}<select aria-label={k[0].toUpperCase()+k.slice(1)} value={label[k]} onChange={ev=>update('labels',index,{[k]:ev.target.value})}>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
 <div className="pair">{['title','focus'].map(k=><label key={k}>{k==='title'?'Shot title':'Emphasis'}<input maxLength={k==='title'?45:30} value={label[k]} onChange={ev=>update('labels',index,{[k]:ev.target.value})}/></label>)}</div>
 </>;
}

export function Review({job,submit,close,liveButton,chatOpen,draftRef}){
 const r=job.review,script=r.stage==='script';
 const [edits,set]=useState(()=>structuredClone(r)),[saving,wait]=useState(false),[err,warn]=useState('');
 useEffect(()=>{
  if(!script||!draftRef)return;
  const {title,lines,direction}=edits;
  draftRef.current={token:r.token,data:{title,lines,direction}};
 },[edits,script,r.token,draftRef]);
 if(r.stage==='sound'){
  const levels=edits.cues.map(c=>c.volume);
  async function mix(mute){
   try{wait(true);await submit({token:r.token,id:job.id,edits:{levels:mute?levels.map(()=>0):levels}})}
   catch(e){warn(e.message);wait(false)}
  }
  return <div className="shade"><div className="modal agency large mode" role="dialog" aria-label="Sound review">
   <div className="bar"><b>Sound Designer · Earshot</b><button title="Stay paused" onClick={close}><X/></button></div>
   <p>Audition each effect on its own. Adjust its level or set it to zero to leave it out. The preview mixes your choices under the narration.</p>
   {edits.cues.map((c,i)=><article key={i}>
    <strong>Scene {c.scene} · {job.episode.scenes[c.scene-1].chapter}</strong>
    <p>{c.design} · {c.bed?'Ambience':'Hit at '+c.sync.toFixed(2)+'s'} · {Math.round(c.volume*100)}%</p>
    <div className="row"><audio controls preload="none" src={'/'+c.file} ref={a=>{if(a)a.volume=c.volume}}/>
    <input aria-label={'Level for '+c.effect+' in scene '+c.scene} type="range" min="0" max="1" step=".01" value={c.volume} onChange={ev=>update('cues',i,{volume:+ev.target.value})}/></div>
   </article>)}
   {err&&<p className="error">{err}</p>}
   <div className="footer"><button disabled={saving} onClick={()=>mix(true)}>Skip new effects</button><button className="primary" disabled={saving} onClick={()=>mix(false)}>Approve sound mix</button></div>
  </div></div>
 }
 if(r.stage==='repair')return <div className="shade"><div className="modal agency mode" role="dialog" aria-label="Retry animation">
  <div className="bar"><b>Shot {r.index+1} needs another pass</b><button title="Stay paused" onClick={close}><X/></button></div>
  <p>{job.episode.scenes[r.index].narration}</p>
  {r.image&&<img alt="Rejected frames" src={r.image} style={{width:'100%'}}/>}
  <p className="error">{r.reason}</p>
  <label>Animation direction · optional<textarea maxLength={1800} value={edits.direction??''} placeholder="Keep the current direction" onChange={ev=>set({...edits,direction:ev.target.value})}/></label>
  <p>Earlier shots are saved. Leave this blank to reuse matching plans and drafts when available. Retrying can use additional AI credits.</p>
  {err&&<p className="error">{err}</p>}
  <button className="primary" disabled={saving} onClick={async()=>{
   try{wait(true);await submit({id:job.id,token:r.token,edits:{direction:edits.direction?.trim()||''}})}
   catch(e){warn(e.message);wait(false)}
  }}>Retry shot {r.index+1}</button>
 </div></div>;
 const issue=script&&r.direction?directionIssue(edits.direction):'';
 function update(k,i,v){set(o=>({...o,[k]:o[k].map((x,j)=>i===j?{...x,...v}:x)}))}
 function line(i,key,label){
  return <label>{label}<textarea value={edits.lines[i][key]} onChange={ev=>update('lines',i,{[key]:ev.target.value})}/></label>
 }
 async function approve(rewrite){
  try{wait(true);await submit({token:r.token,id:job.id,edits:script?{title:edits.title,direction:edits.direction,lines:edits.lines}:{labels:edits.labels,rewrite}})}
  catch(e){warn(e.message);wait(false)}
 }
 return <div className={chatOpen?'shade withChat':'shade'}><div className="modal agency large mode" role="dialog" aria-label="Production approval">
 <div className="bar"><b><ShieldCheck/> {script?'Review hook, script & direction':'Review storyboard'}</b><button onClick={close} title="Pause review"><X/></button></div>
 {liveButton}
 {script&&<p>Manual mode · The team is paused. Close this window to inspect the timeline, or approve to continue.</p>}
 <p className="notice">{job.episode.scenes.length} {job.episode.scenes.length===1?'shot':'shots'} · {job.episode.fps} fps · {job.episode.quality||1080}p · {Math.round(job.episode.scenes.reduce((n,s)=>n+s.durationSec,0))}s {script?'planned':'on timeline'}</p>
 {script&&job.episode.story&&<article>
 <strong>{job.episode.story.question}</strong>
 <p>{job.episode.story.answer}</p>
 <p>Target {job.episode.duration}s · {edits.lines.reduce((n,l)=>n+(l.spoken.trim().split(/\s+/).filter(Boolean).length),0)} spoken words · Aim for {job.episode.wordBudget.min}–{job.episode.wordBudget.max}</p>
 {job.episode.storyReview?.ok===false&&<p className="error" role="alert">{job.episode.storyReview.reason}</p>}
 {r.timingNote&&<p className="notice">{r.timingNote}</p>}
 {r.voice&&<p>Approval starts narration that may use credits before animation. The studio checks the complete reading against your target.</p>}
 </article>}
 {script?<><label>Working title<input value={edits.title} maxLength={100} onChange={ev=>set({...edits,title:ev.target.value})}/></label>
 {r.alternatives?.length>0&&<><h3>Choose an opening</h3><p>yt-script · Scores use English patterns and may underrate Hinglish. They do not predict retention.</p>
 {[r.lines[0],...r.alternatives].map((v,i)=><button className={'choice '+(v.caption===edits.lines[0].caption?'chosen':'')} key={i} onClick={()=>update('lines',0,v)}>{v.caption===edits.lines[0].caption?<Check/>:<ChevronRight/>}{v.caption}<small style={{marginLeft:'auto'}}>{r.scores?.find(x=>x.hook===v.caption.trim().replace(/\s+/g,' '))?.verdict??'Unscored'}</small></button>)}</>}
 {r.direction&&<label>Visual direction<textarea aria-label="Visual direction" aria-invalid={!!issue} style={{minHeight:110}} value={edits.direction} onChange={ev=>set({...edits,direction:ev.target.value})}/>
 <small>{edits.direction.trim().length} / {directionLimit} characters</small></label>}
 {r.voice&&<p className="notice">The selected voice reads the spoken text. Keep it in sync with any edits to your captions.</p>}</>:null}
 {!script&&job.episode.scenes.every(s=>s.film)?<Storyboard job={job} edits={edits} update={update} saving={saving} rewrite={approve}/>:job.episode.scenes.map((s,i)=><article key={i}>
 <b>{String(i+1).padStart(2,'0')} · {s.chapter}</b>
 {script?<>{line(i,'caption',i===0?'Hook · on-screen words':'On-screen words')}{r.voice&&line(i,'spoken','Spoken text')}</>:<>
 {s.art&&<div className="visual"><img alt={s.chapter} src={s.art.image} style={{background:s.art.background}}/><div>{['title','focus'].map(k=><label key={k}>{k==='title'?'Headline':'Emphasis'}<input value={edits.labels[i][k]} onChange={ev=>update('labels',i,{[k]:ev.target.value})}/></label>)}</div></div>}
 <p>{s.narration}</p></>}
 </article>)}
 {err&&<p className="error">{err}</p>}
 <div className="footer">{issue&&<span className="error" role="alert">{issue}</span>}<button onClick={close}>Stay paused</button><button className="primary" disabled={saving||!!issue} onClick={()=>approve()}><Check/>{script?r.voice&&job.episode.story?'Approve script & generate speech':'Approve script & direction':r.voice&&!job.episode.story?'Approve & generate speech':'Approve storyboard'}</button></div>
 </div></div>
}
