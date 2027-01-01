import React,{useState,useEffect,useRef} from 'react';
import {ShotReview} from './ShotReview';
import {MessagesSquare,ChevronLeft,ChevronRight,Lock,Unlock,Copy,Trash2,Check,Send,Undo2,Redo2,RefreshCw,LoaderCircle,History,X,SlidersHorizontal,Mic2,ImagePlus} from 'lucide-react';
import './editor.css';
import {Mascot} from './Mascot';
import {cast} from './cast.mjs';
import {sets,cameras,lights,actions} from './film.mjs';

const agents=cast.map(member=>member.role);
const hintsByRole={
  "Director": "Give the opening a darker look and tighten the pacing.",
  "Script editor": "Rewrite this in conversational Hinglish.",
  "Art director": "Make the palette darker with warm highlights.",
  "Illustrator": "Redraw this with a detailed city backdrop.",
  "Voice artist": "Slow the delivery to 0.9×.",
  "Video editor": "Add a chime and use a quick fade.",
  "Publisher": "Suggest a clearer title and shorten the thumbnail text.",
  "Researcher": "Which examples from the latest scan match this idea?",
  "Quality check": "Check for inconsistencies in the numbers and script.",
  "Creative Animator": "Have the subject pause, then reach out. Follow the hand with a slow camera move.",
  "Sound Designer": "Lower the effects by half in this shot and add a soft coin sound at 1 second.",
  "Video Critic": "Explain the export review and list changes by timestamp."
};
const choices=(arr)=>arr.map(name=><option key={name}>{name}</option>);
const chatOnly=['Researcher','Publisher'];
const pretty=t=>new Date(t).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
import {FrameMarkup} from './FrameMarkup';
export function Editor({job,api,archive,catalogue,session,update,preview,compare,close,commit,visit,voices,loadVoice,voice,selectVoice}){
 const {index,role,tab,whole,busy}=session;
 const e=job.episode,s=e.scenes[index];
 const [message,write]=useState(session.suggestion||''),[messages,chat]=useState([]),[error,warn]=useState(''),[progress,note]=useState('');
 const [paid,allow]=useState(false),[search,query]=useState(''),[style,look]=useState(''),[direction,describe]=useState('');
 const bottom=useRef(),sending=useRef(false);
 const [outgoing,setOutgoing]=useState(null);
 const locked=s.locked,branch=archive.filter(x=>(x.group||x.id)===(job.group||job.id));
 const parent=branch.find(x=>x.id===job.parent),child=branch.find(x=>x.id===session.redo?.[0]&&x.parent===job.id)||branch.find(x=>x.parent===job.id);
 const scope=whole?0:index+1;
 const patch=fields=>update(v=>({...v,...fields}));
 const go=i=>patch({index:i,whole:false,tab,role:chatOnly.includes(role)?'Director':role});
 useEffect(()=>{let live=true,timer;
  async function tick(){
   try{
    const r=await api('/revise',{id:job.id,op:'status'});
    if(!live)return;
    chat(r.messages);
    note(r.progress||'');
    if(r.progress)setOutgoing(current=>current&&!current.received?{...current,received:true}:current);
   }catch(err){if(live&&!busy)warn(err.message)}
   if(live&&busy)timer=setTimeout(tick,1100);
  }
  tick();
  return ()=>{live=false;clearTimeout(timer)};
 },[job.id,busy]);
 useEffect(()=>{look('');describe('');warn('');allow(false)},[index,job.id]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:'nearest'})},[messages.length,role,tab,scope,outgoing,preview]);
 async function send(action,params={}){
  if(busy||sending.current)return;
  sending.current=true;
  const isChat=action==='chat';
  if(isChat){
   setOutgoing({text:params.message,received:false});
   write('');
  }
  warn('');note('');patch({busy:true});
  try{
   const r=await api('/revise',{op:'preview',id:job.id,role,scope:action==='manual'?index+1:scope,style,voice,allowSpeech:paid,action,...params});
   if(r.messages)chat(r.messages);
   if(r.token)patch({preview:r,before:false,busy:false,mark:null});
   else patch({busy:false});
  }catch(err){
   if(isChat)write(params.message);
   warn(err.message);patch({busy:false});
  }finally{sending.current=false;setOutgoing(null)}
 }
 async function finish(op){
  patch({busy:true});warn('');
  try{
   const r=await api('/revise',{op,id:job.id,token:preview.token});
   if(preview.recovered)window.history.replaceState(null,'',location.pathname);
   if(op==='accept')await commit(r,preview.index);
   else patch({preview:null,busy:false,before:false});
  }catch(err){
   patch(op==='discard'||err.message.includes('expired')?{preview:null,before:false,busy:false}:{busy:false});
   warn(err.message)
  }
 }
 const change=(kind,value='',extra='')=>({kind,value,extra,scene:index+1});
 const single=(...args)=>send('manual',{changes:[change(...args)]});
 const voiceBox=<div className="revVoice">
 <label className="permit"><input type="checkbox" checked={paid} onChange={ev=>{allow(ev.target.checked);if(ev.target.checked&&!voices.length)loadVoice()}}/><Mic2/> Allow speech generation · may use credits</label>
 {paid&&<p>Speech is billed when generating the preview, even if you reject it.</p>}
 {paid&&<div className="row"><select aria-label="Saved voice" value={voice} onChange={ev=>selectVoice(ev.target.value)}><option value="">Select a voice</option>{voices.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select><button title="Reload voices" onClick={loadVoice}><RefreshCw/></button></div>}
 </div>;
 const thread=messages.filter(m=>m.role===role&&(m.sceneId!==undefined?m.sceneId===(scope?s.id:null):m.scope===scope));
 return <aside className="reviser">
 <div className="bar"><b>{tab==='Chat'&&!preview?<Mascot role={role} active={busy}/>:<MessagesSquare/>} {tab==='Chat'&&!preview?'Chat with '+role:'Revision studio'}</b><button title="Close editor" disabled={busy||!!preview} onClick={close}><X/></button></div>
 {preview?<><div className="tabs"><button className={session.before?'on':''} onClick={()=>compare(true)}>Before</button><button className={!session.before?'on':''} onClick={()=>compare(false)}>After</button></div>
 <div className="revScroll">
 <strong>Proposed changes</strong><p>{preview.reply}</p>
 {preview.agents?.length>0&&<p className="mint">{preview.agents.join(' · ')}</p>}
 {preview.notes.map((n,i)=><p className="revNote" key={i}>{n}</p>)}
 {preview.draft&&<div className="revCard"><strong>YouTube draft</strong>
 {preview.episode.scenes[preview.draft.scene]?.art&&<div className="revCover"><b>{preview.draft.headline}</b><img src={preview.episode.scenes[preview.draft.scene].art.image} alt="Proposed thumbnail subject"/></div>}
 <p>{preview.draft.title}</p><p>Cover concept · Scene {preview.draft.scene+1} · {preview.draft.headline}</p><p>{preview.draft.description}</p><p>{preview.draft.tags}</p></div>}
 <p>{preview.recovered?'This recovered preview stays available at this link until you accept or reject it. Accept to save a new version.':'Accept within one hour to save a new version.'} Your existing exports and uploads stay unchanged.</p>
 </div>
 <p className="error">{error}</p>
 <div className="row revFoot"><button className="outline" disabled={busy} onClick={()=>finish('discard')}>Reject</button><button className="primary" disabled={busy} onClick={()=>finish('accept')}><Check/> Accept revision</button></div></>:<>
 <div className="tabs">{['Chat','Scene','Versions'].map((name,i)=>{const Icon=[MessagesSquare,SlidersHorizontal,History][i];return <button key={name} className={tab===name?'on':''} disabled={busy} onClick={()=>patch({tab:name,whole:name==='Scene'?false:chatOnly.includes(role)||whole})}><Icon/>{name}</button>})}</div>
 {session.mark&&<FrameMarkup source={session.mark} busy={busy} error={error} progress={progress} close={()=>patch({mark:null})} submit={(text,mark)=>send('manual',{changes:[change('redraw',text)],mark})}/>}
 <fieldset disabled={busy} className="revForm">
 {tab!=='Versions'&&<div className="revScope">
 <select aria-label="Editing scope" value={tab==='Scene'?index+1:scope} onChange={ev=>+ev.target.value?go(+ev.target.value-1):patch({whole:true})}>
 {tab==='Chat'&&<option value={0}>Whole video</option>}
 {e.scenes.map((v,i)=><option key={v.id} value={i+1}>{i+1} · {v.chapter}{v.locked?' · Locked':''}</option>)}</select>
 {(!whole||tab==='Scene')&&<button title={locked?'Unlock scene':'Lock scene'} className={locked?'mint':''} onClick={()=>single('lock',locked?'no':'yes')}>{locked?<Lock/>:<Unlock/>}</button>}
 </div>}
 {tab==='Chat'?<>
 <select aria-label="Chat with agent" value={role} onChange={ev=>patch({role:ev.target.value,whole:chatOnly.includes(ev.target.value)||whole})}>{choices(agents)}</select>
 {role==='Art director'&&<div className="directorSwitch"><span>Visual changes only</span><button onClick={()=>patch({role:'Director'})}>Switch to Director <ChevronRight size={14}/></button></div>}
 <div className="revScroll" role="log" aria-label="Agent conversation">
 {!thread.length&&!outgoing&&<div className="intro"><Mascot role={role}/><strong>{role}</strong><p>{role==='Director'?'I can coordinate script, art, sound, timing and publishing changes. Choose a scene or the whole video.':role==='Researcher'?'Ask about recent scan results or enter an optional live YouTube search below.':role==='Publisher'?'Edit your YouTube draft. Review and render the thumbnail in Publisher after accepting.':'Ask a question or describe a change. You can preview it before saving.'}</p><button className="example" onClick={()=>write(hintsByRole[role])}>{hintsByRole[role]}</button></div>}
 {thread.map((m,i)=><div key={i}><p className="bubble" dir="auto">{m.message}</p><strong>{m.role}</strong><p dir="auto">{m.reply}</p>
 {m.beat&&<details><summary>Shot {m.shot}</summary><p dir="auto">{m.beat}</p></details>}</div>)}
 {outgoing&&<div>
  <p className="bubble" dir="auto">{outgoing.text}</p>
  <strong>{role}</strong>
  <p role="status" aria-label={outgoing.received?'Reviewing request':'Sending message'}><LoaderCircle className="spin"/></p>
 </div>}
 <div ref={bottom}/>
 </div>
 {role==='Researcher'&&<input aria-label="Live YouTube search" value={search} onChange={ev=>query(ev.target.value)} placeholder="Optional live YouTube query" maxLength={120}/>}
 {['Director','Voice artist','Script editor'].includes(role)&&voiceBox}
 <div className="composer"><textarea aria-label="Agent message" rows={3} value={message} maxLength={2200} onChange={ev=>write(ev.target.value)} placeholder={'Message '+role+'…'} onKeyDown={ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!ev.nativeEvent.isComposing){ev.preventDefault();if(message.trim()&&!busy)send('chat',{message,query:search})}}}/>
 <div className="row"><small>Shift + Enter for a new line</small><button className="primary" disabled={!message.trim()} title={'Send to '+role} onClick={()=>send('chat',{message,query:search})}><Send/>Send to {role}</button></div></div>
 </>:tab==='Versions'?<>
 <div className="row revUndo"><button disabled={!parent} onClick={()=>visit(parent,[job.id,...(session.redo||[])])}><Undo2/> Undo</button><button disabled={!child} onClick={()=>visit(child,session.redo?.slice(1))}><Redo2/> Redo</button></div>
 <div className="revScroll"><p>Open a saved version to compare or branch from it. Restoring creates a fresh copy.</p>
 {branch.map((r,i)=><article key={r.id}><small>V{branch.length-i} · {pretty(r.time)}</small><p>{r.change||r.title}</p>{job.id===r.id?<strong className="mint">Viewing this version</strong>:<div className="row"><button className="outline" onClick={()=>visit(r)}>Open</button><button onClick={()=>send('restore',{source:r.id})}>Restore</button></div>}</article>)}</div>
 </>:<div className="revScroll" key={s.id}>
 {locked?<p>This scene is locked. Use the lock above to unlock it.</p>:<>
 <div className="revOps">
 <button title="Move earlier" disabled={!index} onClick={()=>single('move',String(index))}><ChevronLeft/></button>
 <button title="Move later" disabled={index===e.scenes.length-1} onClick={()=>single('move',String(index+2))}><ChevronRight/></button>
 <button title="Duplicate scene" onClick={()=>single('duplicate')}><Copy/> Duplicate</button>
 <button title="Delete scene" className="error" disabled={e.scenes.length===1} onClick={()=>single('delete')}><Trash2/></button>
 </div>
 <button className="wide mint" onClick={()=>patch({tab:'Chat',role:'Director',whole:false})}><MessagesSquare/> Chat about this scene</button>
 <SceneForm key={job.id+s.id} scene={s} submit={ops=>send('manual',{changes:ops.map(op=>change(...op))})} voiceBox={voiceBox} single={single} api={api} paid={paid} voice={voice}/>
 <div className="revCard"><strong>Regenerate animation</strong>
 <label>Visual style<select value={style} onChange={ev=>look(ev.target.value)}><option value="">Current style</option>{catalogue.map(v=><option key={v.slug} value={v.slug}>{v.name}</option>)}</select></label>
 {s.motionCode?.spatial&&<p className="mint">{s.motionCode.speakers?(s.lipSync?s.lipSync.cues.length+' lip-sync cues · follows voice edits':'Speaker ready · add narration to animate speech'):'3D scene · off-screen narration'}</p>}
 {s.motionCode&&<MotionSource key={s.motionCode.hash} motion={s.motionCode} single={single}/>}
 <textarea rows={3} aria-label="Artwork instructions" value={direction} onChange={ev=>describe(ev.target.value)} placeholder="Describe the new scene…"/>
 <button className="outline" onClick={()=>single('redraw',direction.trim()||'Create a fresh composition in the selected style.')}><ImagePlus/> {s.motionCode?'Rewrite animation':'Redraw with AI'}</button></div>
 </>}
 </div>}
 </fieldset>
 {busy&&(!outgoing||outgoing.received)&&<p className="mint"><LoaderCircle className="spin"/> {progress||'Working…'}</p>}
 {error&&<p className="error" role="alert">{error}</p>}
 </>}
 </aside>
}
function MotionSource({motion,single}){
 const [code,edit]=useState(motion.code);
 const [error,warn]=useState('');
 const stats=motion.analysis;
 return <details>
 <summary>Animation review and source</summary>
 <ShotReview motion={motion}/>
 {stats?.readcheck&&<p>Layout checked · {stats.readcheck.frames} frames in this format, {stats.readcheck.alternate} in the other · up to {stats.readcheck.labels} labels and {stats.readcheck.subjects} subject markers per frame.</p>}
 {stats&&<p>Largest change at frame {stats.largestChange} · longest unchanged stretch {stats.longestHoldFrames} frames</p>}
 <label>Shot program · {motion.spatial?'3D':'2D'}
 <textarea rows={10} spellCheck={false} value={code} maxLength={24000} onChange={e=>edit(e.target.value)}/></label>
 <div className="row">
 <button disabled={code===motion.code||!code.trim()} onClick={()=>single('sourceCode',code)}>Preview code edit</button>
 <button onClick={()=>edit(motion.code)}>Revert</button>
 <a download={'sun-'+(motion.spatial?'3d':'2d')+'-shot.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(code)}>Save source</a>
 </div>
 <label>Load shot source<input type="file" accept=".txt,.js" onChange={async e=>{
  const f=e.target.files?.[0];if(!f)return;
  try{
   if(f.size>96000)throw Error('Choose a smaller program.');
   const value=await f.text();
   if(value.length>24000)throw Error('Limit the program to 24,000 characters.');
   edit(value);warn('');
  }catch(err){warn(err.message)}
 }}/></label>
 {error&&<p role="alert">{error}</p>}
 </details>
}

function SceneForm({scene:s,submit,single,voiceBox,paid,voice,api}){
 const [importing,setImporting]=useState(false),[message,setMessage]=useState('');
 async function recording(ev){
  const file=ev.target.files?.[0];ev.target.value='';
  if(!file)return;
  if(file.size>16*1024*1024){setMessage('Choose up to 16 MB per scene.');return}
  setImporting(true);setMessage('');
  try{
   const data=await new Promise((ok,fail)=>{
    const reader=new FileReader();
    reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=()=>fail(Error('Cannot read this file.'));
    reader.readAsDataURL(file);
   });
   const {id}=await api('/recording',{data});
   await single('recording',id);
  }catch(e){setMessage(e.message)}finally{setImporting(false)}
 }
 const staging=s.motionCode||!s.film?{}:s.style==='hd-2d'?{set:sets,camera:cameras,light:lights,action:actions}:{camera:cameras,action:actions};
 const original={...s.film,chapter:s.chapter,duration:String(s.durationSec),transition:s.transition||'fade',narration:s.narration,spoken:s.speechText||s.narration,headline:s.art?.title,focus:s.art?.focus,motion:s.art?.motion||'zoom'};
 const [form,set]=useState({...original,sound:'',at:'0',pace:'1.05',trim:'0'});
 const field=k=>({value:form[k],onChange:ev=>set({...form,[k]:ev.target.value})});
 const ops=[...Object.keys(staging),'chapter','duration','transition',...(s.art?['headline','focus','motion']:[])].filter(k=>form[k]!==original[k]).map(k=>[k,form[k]]);
 if(form.narration!==original.narration||form.spoken!==original.spoken)ops.push(['narration',form.narration,form.spoken]);
 if(+form.trim)ops.push(['trim',form.trim]);
 if(form.sound)ops.push(['sound',form.sound,form.at]);
 return <>
 <div className="revCard"><strong>Scene details</strong>
 <label>Chapter<input maxLength={20} {...field('chapter')}/></label>
 {s.art&&<><label>Headline<input maxLength={45} {...field('headline')}/></label><label>Highlight<input maxLength={30} {...field('focus')}/></label>
 {!s.motionCode&&s.style!=='hd-2d'&&<label>Motion<select {...field('motion')}>{choices(['zoom','pan','tilt','draft'])}</select></label>}</>}
 {Object.entries(staging).map(([k,list])=><label key={k}>{k[0].toUpperCase()+k.slice(1)}<select {...field(k)}>{choices(list)}</select></label>)}
 <div className="pair"><label>Duration (s)<input type="number" step=".1" min=".5" {...field('duration')}/></label><label>Trim start (s)<input type="number" min="0" step=".1" {...field('trim')}/></label></div>
 <label>Transition<select {...field('transition')}>{choices(['fade','cut','quick','soft'])}</select></label>
 <div className="pair"><label>Effect<select {...field('sound')}><option value="">Keep</option>{choices(['pop','chime','sweep','impact','coin','pixel','steps','paper','water','keys','glass','street','wind','fire','rain','swish','hit','bubble','retro','success','knock','door','swell','click','none'])}</select></label><label>At (s)<input type="number" min="0" step=".1" {...field('at')}/></label></div>
 {s.sfx?.length>0&&<p>{s.sfx.map(c=>c.file.split('/').pop()+' · '+c.atSec+'s').join(', ')}</p>}
 <label>Caption<textarea rows={3} maxLength={750} {...field('narration')}/></label>
 <label>Spoken text · keep in sync<textarea rows={3} maxLength={900} {...field('spoken')}/></label>
 {voiceBox}
 <button className="primary" disabled={!ops.length} onClick={()=>submit(ops)}>Preview changes</button>
 </div>
 <div className="revCard"><strong>Voiceover</strong>
 <label>Import a recording · up to 16 MB<input type="file" disabled={importing} accept="audio/*" onChange={recording}/></label>
 {importing&&<p role="status">Measuring recording…</p>}
 {message&&<p role="alert">{message}</p>}
 <label>Pace · {form.pace}×<input type="range" min=".7" max="1.4" step=".05" {...field('pace')}/></label>
 <button className="outline" disabled={!paid||!voice} onClick={()=>submit([...ops,['voice',form.pace]])}><Mic2/> Regenerate speech</button>
 {s.audioFile&&<button onClick={()=>single('mute')}>Remove voice</button>}
 </div></>
}
