import React,{useEffect,useRef,useState} from 'react';
import {ArrowUp,Check,MessagesSquare,X} from 'lucide-react';
import './live.css';
import {Mascot} from './Mascot';

const sample='Hook the viewer in the first 10 seconds. Start with the surprising result, explain why it matters and skip the greeting.';
const labels={queued:'Queued',working:'Applying',thinking:'Thinking',applied:'Applied',answered:'Answered',unchanged:'No change',failed:'Failed',stopped:'Stopped'};
function receipt(m){
 if(m.kind==='ask')return 'Got it. I’m checking your question against the current production.';
 if(m.stage==='script')return 'Got it. I’ll review your direction with the current draft.';
 return 'Got it. I’ll use your direction starting with shot '+m.shot+'. The current shot may run again.';
}
export function LiveChat({job,role,choose,api,draftRef}){
 const {messages,stage,shot}=job.live;
 const [kind,setKind]=useState('direct'),[value,type]=useState(''),[busy,setBusy]=useState(false),[error,warn]=useState('');
 const input=useRef(),tail=useRef(),sending=useRef(false);
 const [outgoing,setOutgoing]=useState(null);
 const delivered=outgoing&&messages.slice(outgoing.start).some(m=>m.role===outgoing.role&&m.message===outgoing.message);
 const writing=['writing','review'].includes(stage),animation=stage==='animation';
 const allowed=writing?['Director','Script editor','Art director']:animation?['Director','Art director','Illustrator','Creative Animator']:[];
 const canDirect=allowed.includes(role);
 const chatOnly=!writing&&!animation;
 const talk=kind==='ask'||!canDirect;
 const latest=messages.at(-1);
 useEffect(()=>{input.current?.focus();warn('')},[role]);
 useEffect(()=>{tail.current?.scrollIntoView({block:'nearest'})},[messages.length,latest?.status,role,outgoing]);
 const closed=job.status!=='running'||stage==='closed'||job.uploading;
 const pick=name=>{choose(name);setKind(allowed.includes(name)?'direct':'ask')};
 const send=async()=>{
  const message=value.trim();if(!message||busy||closed||sending.current)return;
  const token=stage==='review'?job.review?.token:undefined;
  const draft=draftRef.current?.token===token?draftRef.current?.data:undefined;
  sending.current=true;
  setBusy(true);warn('');type('');
  setOutgoing({message,role,start:messages.length,stage:writing?'script':'animation',shot,kind:talk?'ask':'direct'});
  try{
   const result=await api('/live',{id:job.id,message,role,kind:talk?'ask':'direct',stage,shot,token,...(!talk&&token?{draft}:{})});
   setOutgoing(m=>({...m,received:true,reply:result.reply}));
  }catch(e){type(value);setOutgoing(null);warn(e.message)}finally{sending.current=false;setBusy(false)}
 };
 if(!role)return null;
 return <div className="liveDesk" role="dialog" aria-label="Live production chat">
  <div className="liveBar"><MessagesSquare size={17}/><b>Live chat</b><small>{closed?'Ended':writing?'Script':animation?'Animation':'Production'}</small><button aria-label="Close live chat" onClick={()=>choose('')}><X size={17}/></button></div>
  <label className="liveTo"><Mascot role={role}/>To<select aria-label="Live agent" disabled={busy} value={role} onChange={ev=>pick(ev.target.value)}>
  {['Director',...job.agents.map(a=>a.name)].map(name=><option key={name}>{name}</option>)}</select></label>
  {role==='Art director'&&!closed&&<div className="directorSwitch"><span>Visual changes only</span><button disabled={busy} onClick={()=>choose('Director')}>Switch to Director →</button></div>}
  <div role="log" className="liveThread" aria-label="Production conversation">
   {!messages.length&&!outgoing&&<div className="liveStart"><b>Talk to the team</b><p>Ask about the current work or give a creative note. Everyone on this run shares the conversation.</p></div>}
   {messages.map(m=><div key={m.key} className="liveItem">
    <div className="liveSent">{m.message}</div>
    <div className="liveWho"><Mascot role={m.role}/><strong>{m.role}</strong><small className={m.status}>{m.status==='applied'&&<Check size={12}/>} {labels[m.status]}</small></div>
    {['queued','thinking','working'].includes(m.status)&&<p>{receipt(m)}</p>}
    {m.reply&&<p>{m.reply}</p>}
    {m.after&&<div className="liveChange"><small>Shot {m.shots[0]}{m.shots.length>1?' · '+m.shots.length+' shots updated':''}</small><del>{m.before}</del><div>{m.after}</div></div>}
    {m.art&&<details><summary>Updated visual direction</summary><p>{m.art}</p></details>}
   </div>)}
   {outgoing&&!delivered&&!closed&&<div className="liveItem">
    <div className="liveSent">{outgoing.message}</div>
    <div className="liveWho"><Mascot role={outgoing.role} active/><strong>{outgoing.role}</strong></div>
    <p>{outgoing.received?outgoing.reply||receipt(outgoing):'Sending your message…'}</p>
   </div>}
   <div ref={tail}/>
  </div>
  {closed?<p className="liveHelp">Live chat has ended. Use Chat with Director on the completed cut for more changes.</p>:<>
   <div className="liveTabs"><button disabled={busy||!canDirect} aria-pressed={!talk} onClick={()=>setKind('direct')}>Give direction</button>
    <button disabled={busy} aria-pressed={talk} onClick={()=>setKind('ask')}>Ask only</button></div>
   <p className="liveHelp">{talk?
    (canDirect?'Questions leave the current work unchanged.':chatOnly?'This stage accepts questions. Use the review or edit the finished cut for changes.':writing?'For changes, choose the Script editor or Director.':'The script is locked. Select Director to change the visuals.'):
    animation?'Updates shot '+shot+' and following shots. The current shot or batch may run again.':
    job.mode==='auto'?'Applies to the draft before recording. Autopilot continues automatically.':
    stage==='review'?'Updates the draft and returns it for approval.':'Applied after drafting, before you approve the script.'}</p>
   {!talk&&writing&&role!=='Art director'&&!value&&<button className="liveExample" onClick={()=>{type(sample);input.current?.focus()}}>Hook viewers in 10 seconds</button>}
   <div className="liveComposer"><textarea aria-label="Message the live agent" maxLength={1800} ref={input} value={value} disabled={busy}
    placeholder={talk?'Ask '+role+'…':'Give direction to '+role+'…'} onChange={ev=>type(ev.target.value)}
    onKeyDown={ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!ev.nativeEvent.isComposing){ev.preventDefault();send()}}}/>
    <button aria-label={talk?'Send question':'Send direction'} disabled={busy||!value.trim()} onClick={send}><ArrowUp size={17}/></button>
   </div>
   {error&&<p className="error" role="alert">{error}</p>}
  </>}
 </div>;
}
