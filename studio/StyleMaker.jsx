import React,{useState,useEffect,useRef} from 'react';
import {ArrowRight, Check, Clapperboard, Film, Link2, Upload, Wand2, LoaderCircle} from 'lucide-react';
import './references.css';

export function StyleSummary({r}){
 return <div className="styleSummary">
  <div className="paletteStrip">{r.palette.map(color=><span key={color} style={{background:color}} title={color}/>)}</div>
  <div className="paletteCodes">{r.palette.join('   ')}</div>
  <div className="styleStats">
   <span><strong>{r.duration}s</strong>Source · {r.format.replace('x',':')}</span>
   <span><strong>{r.shots}</strong>Estimated shots</span>
   <span><strong>{r.median}s</strong>Median shot</span>
  </div>
  <div className="tempoStrip" aria-label="Relative shot lengths">{r.rhythm.map((d,i)=><i key={i} style={{flex:d}} title={d+' seconds'}/>)}</div>
  <p><strong>Drawing</strong> · {r.drawing}<br/><strong>Light</strong> · {r.lighting}<br/><strong>Motion</strong> · {r.motion}, {r.camera}</p>
  <small>Estimated by {r.detector} at {r.fps} fps{r.subtitleFilter?' · lower caption area excluded':''}</small>
  {r.warning&&<p role="status">{r.warning}</p>}
 </div>
}

export function StyleMaker({api,config,saved}){
 const [input,mode]=useState('link'),[link,paste]=useState(''),[clip,file]=useState(null);
 const [ignore,filter]=useState(true),[smart,assist]=useState(false),[pending,wait]=useState(''),[error,warn]=useState('');
 const [draft,result]=useState(null),[name,rename]=useState(''),[notes,edit]=useState('');
 const [cover,chooseCover]=useState(null);
 const controller=useRef(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function inspect(){
  warn('');wait(input==='link'?'Reading the video and measuring shots…':'Measuring color, motion and cuts…');
  const task=new AbortController();controller.current=task;
  try{
   const local=input==='file';
   if(local&&clip.size>256*1024*1024)throw Error('Choose a file smaller than 256 MB.');
   const url=local?'/style-maker/file?ignore='+Number(ignore)+'&smart='+Number(smart):'/style-maker/link';
   const res=await fetch(url,{method:'POST',signal:task.signal,headers:{'X-Paisa':'desk'},body:local?clip:JSON.stringify({link,ignore,smart})});
   const body=await res.json();
   if(!res.ok)throw Error(body.error);
   const r=body.reference;
   result(body);edit(r.notes||'');chooseCover(body.covers?.length?0:null);
   rename((r.measures.light<80?'Midnight':r.measures.light>160?'Daylight':'Twilight')+' '+(r.measures.flat>=68?'Ink':'Motion')+' · '+r.median+'s');
  }catch(e){if(!task.signal.aborted)warn(e.message)}finally{wait('')}
 }
 async function save(create){
  warn('');wait('Saving…');
  try{saved(await api('/style-maker/save',{id:draft.id,name,notes,cover}),create)}
  catch(e){warn(e.message)}finally{wait('')}
 }
 return <div className="styleMaker">
  {draft?<>
   {draft.covers?.length>0?<div className="coverPicker" role="group" aria-label="Library cover">
    <div>Library cover<button type="button" disabled={!!pending} aria-pressed={cover===null} onClick={()=>chooseCover(null)}>
     {cover===null&&<Check size={14}/>}Palette only</button></div>
    <div className="coverFrames">{draft.covers.map((url,i)=>
     <button key={i} type="button" disabled={!!pending} aria-pressed={cover===i} aria-label={'Use cover '+(i+1)} onClick={()=>chooseCover(i)}>
      <img alt="" src={url}/>{cover===i&&<Check size={15}/>}
     </button>)}</div>
    <small>{cover===null?'No video frames will be saved.':'Only the selected cover stays on this device. It’s used in the library.'}</small>
   </div>:<small>No preview frame available. This style will use its palette as the cover.</small>}
   <StyleSummary r={draft.reference}/>
   <label>Style name<input maxLength={55} value={name} onChange={e=>rename(e.target.value)}/></label>
   <label>Art direction · optional<textarea value={notes} onChange={e=>edit(e.target.value)} maxLength={1200} placeholder="Thin hand-drawn outlines, expressive eyes, punchy reaction poses…"/></label>
   <p>New videos start with this look, aspect ratio and timing. Bring your own story and characters.</p>
   <div className="makerButtons"><button disabled={!!pending} onClick={()=>{result(null);warn('')}}>Back</button>
   <button className="outline" disabled={!!pending||!name.trim()} onClick={()=>save(false)}>Save style</button>
   <button className="primary" disabled={!!pending||!name.trim()} onClick={()=>save(true)}>Save & create video <ArrowRight/></button></div>
  </>:<>
   <div className="referenceLead"><Wand2/><div><h3>Make a style from a video</h3>
    <p>Study the palette, drawing technique and editing rhythm. Keep the style for any new story.</p></div></div>
   <div className="refTabs">{[['link',Link2,'Paste link'],['file',Upload,'Local video']].map(([key,Icon,title])=><button key={key} aria-pressed={input===key} disabled={!!pending} onClick={()=>{mode(key);warn('')}}><Icon/>{title}</button>)}</div>
   {input==='link'?<label>Video link<input disabled={!!pending} type="url" value={link} placeholder="https://www.youtube.com/watch?v=…" onChange={e=>paste(e.target.value.trim())}/>
    <small>Public YouTube or Reel links with a video-only stream need yt-dlp. Direct HTTPS MP4, MOV and WebM links also work.</small></label>:
    <label className="clipInput"><Film/>{clip?.name||'Choose an MP4, WebM or MOV'}<input type="file" disabled={!!pending} accept="video/mp4,video/webm,video/quicktime,.mov,.m4v" onChange={e=>file(e.target.files?.[0])}/></label>}
   <div className="refChecks">
    <label><input disabled={!!pending} type="checkbox" checked={ignore} onChange={e=>filter(e.target.checked)}/>Ignore lower subtitles during analysis</label>
    <label><input disabled={!!pending||!config.agentReady} type="checkbox" checked={smart} onChange={e=>assist(e.target.checked)}/>Study linework and acting with {config.provider||'your agent'}</label>
    <small>{config.agentReady?'Optional. Sends 12 small frames to your selected agent and may use credits.':'Connect an agent for deeper visual analysis. Local measurements work without one.'}</small>
   </div>
   <p>Use media you can access and analyze. Up to 10 minutes and 256 MB. You can choose a local cover before saving.</p>
   {pending?<div className="makerButtons" role="status"><LoaderCircle className="refSpin"/>{pending}<button className="outline" onClick={()=>controller.current?.abort()}>Cancel</button></div>:
    <button className="primary refAnalyze" disabled={input==='link'?!link:!clip} onClick={inspect}><Clapperboard/> Analyze video</button>}
  </>}
  {error&&<p className="error" role="alert">{error}</p>}
 </div>
}
