import {productionTeam,roleNotes} from './production-team.mjs';
import {Series} from './Series';
import {StyleMaker,StyleSummary} from './StyleMaker';
import {VoiceProfiles} from './VoiceProfiles';
import React,{useState as use,useEffect,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Player} from '@remotion/player';
import {EpisodeVideo} from '../src/compositions/EpisodeVideo';
import {Activity,History,Plus,Play,Pause,Maximize,Monitor,Smartphone,ArrowUpRight,Download,Check,Search,Layers3,Film,AudioLines,PenLine,X,Square,SlidersHorizontal,ChevronRight,RefreshCw,LoaderCircle,TriangleAlert,ChevronsUpDown,SkipBack,SkipForward,Volume2,VolumeX,FileText,Workflow,Clock3} from 'lucide-react';
import './desk.css';
import {Agents,Research,StudioTools,Publisher} from './agents';
import {Updates} from './Updates';
import {Editor} from './editor';
import {MessagesSquare,Lock,Radar} from 'lucide-react';
import {Skills} from './skills';
import {Launch,Review} from './mode';
import {LiveChat} from './live';
import {VideoSettings,validSpec,MotionQuality} from './settings';
import {defaults,referenceTiming} from './spec.mjs';
import {ShieldCheck,Sparkles} from 'lucide-react';
import './sun.css';
import {Mascot, TeamDirectory} from './Mascot';
async function api(url,data){
 const r=await fetch(url,data?{method:'POST',headers:{'X-Paisa':'desk'},body:JSON.stringify(data)}:{});
 const v=await r.json();if(!r.ok)throw Error(v.error);return v;
}
const time=f=>[Math.floor(f/60),Math.floor(f%60)].map(n=>String(n).padStart(2,'0')).join(':');
const stamp=n=>new Date(n).toLocaleTimeString('en-GB');
const resumeLabel=r=>r.completed<r.total?'Resume at shot '+(r.completed+1):
 ({visuals:'Review storyboard',sound:'Continue to sound',mix:'Review sound mix',finish:'Finish preview'})[r.stage];
const colors=['#c5b0ff','#ffae79','#8ad1ff','#f69dcc','#70e0d6','#a5e888','#ffda79','#f4ad75'];
const fav=['hd-2d','swiss-motion','blueprint','iso-infographic','dataviz','impasto','pixel-rpg','ukiyoe','dark-keynote','newsreel'];
const base={slug:'original',name:'Sun Original',group:'Studio'};
function Preview({episode:e,fmt,onScene,onMark,target,comparison,glitches}){
 const player=useRef(null),[frame,seek]=use(0),[playing,play]=use(false),[muted,mute]=use(false);
 const [previewHeight,scalePreview]=use(720);
 const previewWidth={480:854,720:1280,1080:1920}[previewHeight];
 const v=fmt==='9x16',fps=e.fps||30;
 let total=0;const shots=e.scenes.map(s=>{const start=total,d=Math.max(15,Math.round(s.durationSec*fps));total+=d;return {...s,start,d}});
 const index=Math.max(0,shots.findLastIndex(s=>s.start<=frame));
 const props=useMemo(()=>({episode:e}),[e]);
 useEffect(()=>{
  const p=player.current;
  const change=ev=>seek(ev.detail.frame),start=()=>play(true),stop=()=>play(false);
  p.addEventListener('frameupdate',change);p.addEventListener('play',start);p.addEventListener('pause',stop);
  seek(p.getCurrentFrame());
  return ()=>{p.removeEventListener('frameupdate',change);p.removeEventListener('play',start);p.removeEventListener('pause',stop)};
 },[]);
 const screen=useRef(),[markError,markWarning]=use('');
 function mark(){
  const p=player.current;p.pause();
  const now=p.getCurrentFrame(),i=shots.findLastIndex(s=>s.start<=now),s=shots[i],m=s.motionCode;
  const canvases=[...screen.current.querySelectorAll('canvas[data-take]')].filter(c=>c.dataset.take===m?.hash&&c.dataset.frame!==undefined);
  if(!canvases.length||s.locked||m.assets?.length){markWarning('Wait for an unlocked animation frame.');return}
  const a=canvases[0],canvas=document.createElement('canvas');
  canvas.width=a.width;canvas.height=a.height;
  for(const c of canvases)canvas.getContext('2d').drawImage(c,0,0);
  markWarning('');
  onMark({index:i,hash:m.hash,frame:Number(a.dataset.frame),fps,ratio:a.width/a.height,image:canvas.toDataURL()});
 }
 const jump=f=>player.current?.seekTo(Math.max(0,Math.min(total-1,f)));
 useEffect(()=>{if(target!=null&&shots[target]){player.current?.pause();jump(shots[target].start+Math.min(20,shots[target].d-1))}},[target,e]);
 return <>
 <div className="viewer">
  <div className="screen" ref={screen} style={{aspectRatio:v?'9 / 16':'16 / 9'}}>
   <Player ref={player} component={EpisodeVideo} inputProps={props} compositionWidth={v?previewHeight:previewWidth} compositionHeight={v?previewWidth:previewHeight} durationInFrames={total} fps={fps} initialFrame={Math.min(fps,total-1)} style={{width:'100%',height:'100%'}} clickToPlay doubleClickToFullscreen loop/>
  </div>
 </div>
 <div className="transport">
 <code>{time(frame/fps)}<small> / {time(total/fps)}</small></code>
 <div className="row"><button title="Previous shot" onClick={()=>jump(shots[Math.max(0,index-1)].start)}><SkipBack/></button>
 <button title={playing?'Pause':'Play'} className="play" onClick={()=>player.current.toggle()}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
 <button title="Next shot" onClick={()=>jump(shots[index+1]?.start??0)}><SkipForward/></button></div>
 <div className="row"><select aria-label="Playback resolution" title="Preview only · export quality stays the same" style={{width:'auto',minWidth:0,padding:'4px',fontSize:12}} value={previewHeight} onChange={ev=>scalePreview(Number(ev.target.value))}>
 {[480,720,1080].map(h=><option key={h} value={h}>{h}p</option>)}</select>
 {onMark&&shots[index].motionCode&&!shots[index].locked&&!shots[index].motionCode.assets?.length&&<button title="Mark this frame for correction" aria-label="Mark this frame" onClick={mark}><PenLine/></button>}
 <button title="Mute or unmute" onClick={()=>{muted?player.current.unmute():player.current.mute();mute(!muted)}}>{muted?<VolumeX/>:<Volume2/>}</button>
 <button title="Fullscreen" onClick={()=>player.current.requestFullscreen()}><Maximize/></button></div>
 </div>
 <div className="timeline">
 <div className="bar"><b><Film/> Timeline</b><small>{shots.length} scenes</small>{onScene&&<button className="sceneBtn" onClick={()=>onScene(index,'Chat')}><MessagesSquare/> Edit scene {index+1}</button>}{comparison&&<strong className="mint">{comparison}</strong>}<code style={{marginLeft:'auto'}}>{e.quality||1080}p · {fps} FPS</code></div>
 {markError&&<small role="alert">{markError}</small>}
 {glitches?.length>0&&<div className="row" style={{overflowX:'auto',maxWidth:'100%',whiteSpace:'nowrap'}}><small>Check frames</small>{glitches.slice(0,12).map(g=><button key={g.frame} onClick={()=>{player.current?.pause();jump(g.frame)}}>{g.kind} · {g.frame}</button>)}</div>}
 <div className="track"><div className="labels"><Film/><AudioLines/></div>
 <div className="lanes" role="group" aria-label="Timeline. Use arrow keys to seek, Shift and arrow keys for single frames" title="Shift + Left or Right to step a frame" tabIndex={0} onKeyDown={ev=>{if(ev.target===ev.currentTarget&&['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();player.current?.pause();jump((player.current?.getCurrentFrame()??frame)+(ev.key==='ArrowLeft'?-1:1)*(ev.shiftKey?1:fps))}}} onClick={ev=>{const rect=ev.currentTarget.getBoundingClientRect();jump(Math.floor(total*(ev.clientX-rect.x)/rect.width))}}>
 <div className="ticks">{Array.from({length:6},(_,i)=><code key={i}>{time(i*total/fps/6)}</code>)}</div>
 <div className="clips">{shots.map((s,i)=><button key={i} style={{flex:s.d,'--tone':colors[i%6]}} title={s.narration} className={index===i?'selected':''} onClick={ev=>{ev.stopPropagation();jump(s.start+Math.min(15,s.d-1));onScene?.(i,'Scene')}}><code>{String(i+1).padStart(2,'0')}</code><span>{s.locked&&<Lock/>}{s.chapter}</span></button>)}</div>
 <div className="audio">{shots.map((s,i)=><div key={i} style={{flex:s.d}}>{s.audioFile?<><AudioLines/> VO</>:s.narration}</div>)}</div>
 <i className="cursor" style={{left:100*frame/total+'%'}}/>
 </div></div></div></>
}
const fresh=()=>({source:'scratch',scratch:{brief:'',hook:''},research:null,file:''});
const origins=[['scratch','Start from scratch',PenLine],['research','Choose a Researcher suggestion',Radar],['template','Use an existing template',Layers3]];
function App({initial}){
 useEffect(()=>{
  const active=()=>{if(!document.hidden)api('/analytics',{op:'activity'}).catch(()=>{})};
  active();
  document.addEventListener('visibilitychange',active);
  window.addEventListener('focus',active);
  return ()=>{document.removeEventListener('visibilitychange',active);window.removeEventListener('focus',active)};
 },[]);
 const [unfinished,setUnfinished]=use(initial.unfinished||[]);
 const [draft,change]=use(fresh),[hub,showHub]=use(''),[workspace,view]=use('Preview');
 const {source,file}=draft;
 const idea=draft[source];
 const ready=source==='template'?!!file:!!idea?.brief.trim();
 const editIdea=fields=>change(d=>({...d,[d.source]:{...d[d.source],...fields}}));
 const [job,set]=use(initial.state),[archive,past]=use(initial.history),[style,pick]=use(job.style),[fmt,format]=use(job.format),[query,search]=use(''),[cat,group]=use('All categories'),[panel,open]=use(''),[error,warn]=use(''),[log,activity]=use(false),[voices,list]=use(initial.config.voiceProfiles||[]),[voice,select]=use(''),[busy,wait]=use(false),[config,settings]=use(initial.config),[elapsed,tick]=use(Date.now()),[detail,expand]=use(-1);
 const [spec,setSpec]=use(()=>({...defaults(job.format==='9x16'?'short':'long'),fps:job.episode?.fps||30,quality:job.episode?.quality||1080,animation:'preset'}));
 const [exportMode,selectMode]=use(null);
 const renderMode=exportMode&&exportMode.id===job.id?exportMode.mode:job.episode?.renderMode||'live';
 const output={...spec,format:fmt};
 const setOutput=fields=>{
  if(fields.format)format(fields.format);
  setSpec(old=>({...old,...fields}));
 };
 const [personal,setPersonal]=use(()=>initial.catalogue.filter(s=>s.reference));
 const catalogue=useMemo(()=>[base,...personal,...initial.catalogue.filter(s=>!s.reference).sort((a,b)=>(fav.indexOf(a.slug)+1||500)-(fav.indexOf(b.slug)+1||500))],[initial,personal]);
 const useReference=item=>{
  match('tempo');
  const r=item.reference;
  pick(item.slug);
  setOutput({format:r.format,kind:r.format==='9x16'&&r.duration<=180?'short':'long',duration:Math.max(5,Math.round(r.duration)),animation:'creative',explainer:''});
  change(d=>d.source==='template'?{...d,source:'scratch'}:d);
  start();
 };
 const names=k=>catalogue.find(s=>s.slug===k)?.name;
 const current=catalogue.find(s=>s.slug===style);
 const [styleMode,match]=use('tempo');
 let referencePace,timingError;
 if(current?.reference&&source!=='template'){
  try{referencePace=referenceTiming(current.reference,styleMode,output)}
  catch(e){timingError=e.message}
 }
 const [session,update]=use(initial.review?{index:0,tab:'Chat',role:'Art director',whole:true,preview:initial.review}:null);
 const [chatRole,chatWith]=use(''),draftRef=useRef(null);
 useEffect(()=>{chatWith('');draftRef.current=null},[job.id]);
 const liveOpen=job.status==='running'&&job.live&&job.live.stage!=='closed'&&!job.uploading;
 const liveButton=liveOpen?<button className="liveLaunch" onClick={()=>chatWith('Director')}><MessagesSquare size={16}/>Chat with Director<small>Live</small></button>:null;
 const preview=session?.preview,after=preview&&!session.before;
 const editing=job.status==='done'&&job.id;
 const launchEditor=(index=0,tab='Chat',role='Director',whole=false,suggestion='')=>{
  update({index,tab,role,whole,suggestion});
  pick(job.style);format(job.format);
 };
 const running=job.status==='running',lock=running||busy||!!session;
 const paused=!running&&unfinished.find(r=>r.id===job.id);
 useEffect(()=>{if(job.takeover&&job.status==='done')launchEditor(0,'Chat','Director',true)},[job.takeover,job.status]);
 const auto=running&&job.mode==='auto';
 useEffect(()=>{if(job.review&&job.review.stage!=='delivery')open('approval')},[job.review?.token]);
 useEffect(()=>{if(auto){pick(job.style);format(job.format)}},[auto,job.style]);
 const e=after?preview.episode:job.episode,chosenStyle=names(job.style),exportable=job.status==='done'&&!job.movie&&job.style===style&&fmt===job.format;
 const filtered=catalogue.filter(s=>(cat==='All categories'||s.group===cat)&&[s.name,s.group,...(s.uses||[])].join(' ').toLowerCase().includes(query.toLowerCase()));
 useEffect(()=>{
  if(!running)return;
  let live=true,timer;
  async function poll(){
   try{const next=await api('/status');if(!live)return;
    set(old=>({...next,episode:JSON.stringify(old.episode)===JSON.stringify(next.episode)?old.episode:next.episode}));tick(Date.now());
    if(next.status!=='running'){await refreshHistory();return}
   }catch{warn('Studio offline. Reconnecting…')}
   if(live)timer=setTimeout(poll,950)
  }
  poll();return ()=>{live=false;clearTimeout(timer)}
 },[running]);
 useEffect(()=>{const key=ev=>{if(ev.key==='Escape'){if(chatRole)chatWith('');else open(p=>p==='pitches'?p:'')}};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)},[chatRole]);
 async function act(fn){wait(true);warn('');try{await fn()}catch(err){warn(err.message)}finally{wait(false)}}
 async function refreshHistory(){
  const data=await api('/init');
  past(data.history);setUnfinished(data.unfinished||[]);
 }
 const openPaused=r=>act(async()=>{
  const saved=await api('/unfinished/'+r.id);
  setUnfinished(rows=>rows.map(row=>row.id===r.id?saved.checkpoint:row));
  set(saved);pick(saved.style);format(saved.format);activity(false);expand(-1);open('resume');
 });
 const resume=()=>act(async()=>{
  const j=await api('/run',{action:'resume-production',id:paused.id,time:paused.time});
  set(j);open('');activity(false);expand(-1);
 });
 const run=action=>act(async()=>{
  const input=source==='template'?{file}:{brief:idea?.brief.trim(),hook:idea?.hook.trim()};
  const j=await api('/run',['critique','export'].includes(action)?{action,id:job.id,...(action==='export'?{renderMode}:{})}:{action,source,...input,style,...output,voice,styleMode});
  if(action==='build')change(fresh());
  set(j);open('');activity(false);expand(-1);
 });
 const start=()=>{open('setup');api('/init').then(x=>settings(x.config)).catch(err=>warn(err.message))};
 const choosePitch=idea=>{
  const brief=[idea.topic,idea.visual&&'Opening shot · '+idea.visual,idea.pattern&&'Storytelling pattern · '+idea.pattern,'Why this idea · '+idea.reason,'Evidence gaps · '+idea.verify,'Use original scenes. Verify factual claims, label hypotheses and keep a fictional premise consistent.'].filter(Boolean).join('\n');
  change(d=>({...d,source:'research',research:{brief,hook:idea.hook.slice(0,350)}}));start();
 }
 const recent=r=>act(async()=>{const episode=await api('/out/desk/'+r.id+'/episode.json');set({...r,episode,status:'done',logs:[],agents:productionTeam('skipped','Archived run')});format(r.format);pick(r.style);open('');change(fresh())});
 const display=(r,episode,index=0)=>{
  set({...r,episode,status:'done',logs:[],agents:productionTeam('skipped','Saved version')});
  pick(r.style);format(r.format);
  update(v=>({...v,preview:null,before:false,busy:false,index,tab:'Versions'}));
 };
 const commit=async({result,episode},index)=>{
  past(v=>[result,...v]);display(result,episode,index);
  update(v=>({...v,tab:session.tab,redo:[]}));
 };
 const visit=(r,redo)=>act(async()=>{
  display(r,await api('/out/desk/'+r.id+'/episode.json'));
  update(v=>({...v,redo}));
 });
 const control=decision=>act(async()=>set(await api('/approve',{id:job.id,token:job.review.token,edits:{decision}})));
 const status=preview?(after?'After':'Before'):job.review?'Awaiting approval':paused?'Paused · '+paused.completed+'/'+paused.total+' shots':({idle:'Preview',running:'In production',failed:'Needs attention',cancelled:'Stopped',done:'Ready'})[job.status];
 return <><header className="studioHead">
 <Updates api={api} locked={!!(lock||panel||hub)}/>
 <StudioTools current={hub} open={showHub} locked={running||busy} provider={initial.config.provider} jobId={job.id}/>
 <div className="switchMode" aria-label="Production mode">
 <button disabled={lock} className={!auto&&panel!=='launch'?'on':''} onClick={start}><ShieldCheck/> Manual</button>
 <button disabled={lock} className={auto||panel==='launch'?'on':''} onClick={()=>open('launch')}><Sparkles/> Autopilot</button>
 </div>
 <div className="row actions"><button disabled={!!session||busy} title="Previous productions" onClick={()=>act(async()=>{await refreshHistory();open('history')})}><History/><span>History</span></button>
 <button className={ready||running?'outline':'primary'} disabled={lock} onClick={()=>{change(fresh());start()}}><Plus/> New video</button>
 {running?<button className="stopRun" onClick={()=>act(async()=>set(await api('/cancel',{id:job.id})))}><Square/> Stop</button>:
 paused?<button className="primary" disabled={lock||!!paused.issue} onClick={()=>openPaused(paused)}><Play size={15} fill="currentColor"/> Resume</button>:
 ready&&<button className="primary" disabled={busy} onClick={start}><Play size={15} fill="currentColor"/> Produce</button>}</div></header>
 {!session&&<nav className="workspaceNav" aria-label="Workspace">{['Styles','Preview','Team'].map(t=><button key={t} className={workspace===t?'on':''} onClick={()=>view(t)}>{t==='Team'?<Workflow/>:t==='Preview'?<Film/>:<Layers3/>}{t}</button>)}</nav>}
 <main data-workspace={workspace} className={session?'editing':''}>
 <aside className="library"><div className="bar"><b><Layers3/> Style library</b><small>{catalogue.length}</small></div>
 <button className="makeStyle" disabled={lock} onClick={()=>open('maker')}><Sparkles/>Style Maker</button>
 <label className="search"><Search/><input placeholder="Search styles" value={query} onChange={ev=>search(ev.target.value)}/>{query&&<button onClick={()=>search('')}><X/></button>}</label>
 <select aria-label="Style category" value={cat} onChange={ev=>group(ev.target.value)}>{['All categories',...new Set(catalogue.map(s=>s.group))].map(g=><option key={g}>{g}</option>)}</select>
 <div className="styles">{filtered.map(s=><button key={s.slug} disabled={lock} className={style===s.slug?'chosen':''} title={s.reference?undefined:s.uses?.join(' · ')} onClick={()=>{pick(s.slug);if(s.slug!==style||job.style!==style)open('style')}}>
 <img loading="lazy" alt="" src={s.slug==='original'?initial.state.episode?.scenes[0]?.art?.image?.startsWith('data:')&&initial.state.style==='original'?initial.state.episode.scenes[0].art.image:'/pump.svg':'/poster/'+s.slug}/>
 <strong>{s.name}</strong>{style===s.slug&&<i><Check size={14}/></i>}</button>)}
 {!filtered.length&&<p>No matches. Try a different category.</p>}
 </div><a className="credit" href="https://github.com/lemomo-ai/lemo-opuscar" target="_blank" rel="noreferrer">Lemo-Opuscar · LemoLab <ArrowUpRight size={14}/></a></aside>
 <section>
 <div className="bar viewbar"><div className="projectInfo">
 <button className="project" title={e?.title||'New production'} onClick={start} disabled={lock}><span>{e?.title||'New production'}</span><ChevronsUpDown/></button>
 <div className="projectDetails"><span className={'dot '+job.status}/>{status}<span className="dim">/</span><span className="cut">{chosenStyle}</span></div></div>
 <button className="projectSetup" disabled={lock} aria-label="Production settings" title="Production settings" onClick={start}><SlidersHorizontal/></button>
 <div className="ratio">{['16x9','9x16'].map((r,i)=><button disabled={lock} className={fmt===r?'on':''} key={r} onClick={()=>setOutput(defaults(r==='9x16'?'short':'long'))}>{i?<Smartphone/>:<Monitor/>}{r.replace('x',':')}</button>)}</div></div>
 {panel==='approval'&&job.review?.stage==='visuals'&&e?.scenes[0]?.film?<div className="empty">Storyboard preview open</div>:e?<Preview key={(job.id||"preview")+fmt+e.scenes.map(s=>s.durationSec).join()} episode={e} fmt={fmt} target={after?preview.index:preview?Math.min(preview.index,e.scenes.length-1):session?.index} comparison={preview?status:''} glitches={preview?[]:job.glitches} onMark={editing&&!preview&&!session?.busy?mark=>update({index:mark.index,tab:'Scene',role:'Creative Animator',whole:false,mark}):null} onScene={editing&&!preview&&!session?.busy?(i,t)=>launchEditor(i,t):null}/>:<div className="empty">{running&&<LoaderCircle className="spin"/>}{running?'Preparing the storyboard…':job.status==='idle'?<button className="primary" onClick={start}><Plus/> Create your first video</button>:status}</div>}
 </section>
 {session?<Editor {...{job,api,archive,catalogue,session,update,preview,commit,visit,voice,voices}} selectVoice={select} close={()=>update(null)} compare={before=>update(v=>({...v,before}))} loadVoice={()=>act(async()=>{const v=await api('/voices',{});list(v);if(!v.length)warn('No active voices in this workspace.')})}/>:<>
 <aside className="crew"><div className="bar"><b><Workflow/> Production team</b>{running?<small>{job.agents.filter(a=>a.state==='done').length}/{job.agents.filter(a=>a.state!=='skipped').length} steps</small>:<TeamDirectory/>}</div>
 <div className="tabs"><button className={!log?'on':''} onClick={()=>activity(false)}>Agents</button><button className={log?'on':''} onClick={()=>activity(true)}><Activity/> Activity</button><button onClick={()=>open('skills')}>Skills</button></div>
 <button className="editLaunch" disabled={!liveOpen&&!editing} onClick={()=>liveOpen?chatWith('Director'):launchEditor(0,'Chat','Director',true)}>
 <Mascot role="Director" active={liveOpen}/><span><strong>Chat with Director</strong><small>{liveOpen?'Live · Coordinates the team':editing?'Script, visuals, sound & editing':'Available during production'}</small></span><ChevronRight/></button>
 <Agents style={current} job={job} locked={lock} archive={archive} restore={recent} produce={choosePitch}/>
 {panel==='pitches'&&<Research style={current} close={()=>open('setup')} locked={lock} produce={choosePitch}/>}
 {panel==='publish'&&<Publisher key={job.id} close={()=>open('')} job={job} archive={archive} restore={recent} locked={lock}/>}
 <div className={'jobs'+(log||detail!==-1?' expanded':'')}>{log?<>{job.logs.length===0&&<p>Events will appear here when production starts.</p>}{job.logs.map((l,k)=><article key={k}><code>{stamp(l.time)}</code> {l.source||job.agents[l.i].name}<p>{l.note}</p></article>)}</>:job.agents.map((a,i)=>{
 const agentName=a.name;return <React.Fragment key={a.name}><button className={'agent '+a.state} onClick={()=>editing?launchEditor(0,'Chat',agentName,true):liveOpen?chatWith(agentName):expand(detail===i?-1:i)}>
 <Mascot role={agentName} active={a.state==='working'}/><div><strong>{agentName}</strong>{a.state==='working'&&<code> {time(Math.max(0,elapsed-a.start)/1000)}</code>}<span title={a.note}>{['working','failed'].includes(a.state)?a.note:agentName==='Art director'||['waiting','skipped'].includes(a.state)?roleNotes[agentName]:a.note}</span></div>
 {a.state==='working'?<LoaderCircle className="spin"/>:a.state==='done'?<Check/>:a.state==='failed'?<TriangleAlert/>:<ChevronRight/>}</button>
 {detail===i&&<article>{a.state} {a.state==='working'&&time(Math.max(0,elapsed-a.start)/1000)}<p>{a.note||roleNotes[agentName]}</p>
 {agentName==='Script editor'&&e?.scenes.map(s=><p key={s.id}>{s.chapter} · {s.narration}</p>)}
 {['Illustrator','Creative Animator'].includes(agentName)&&e?.scenes.map(s=>s.art?.image&&!!s.motionCode===(agentName==='Creative Animator')&&<img key={s.id} alt={s.chapter} width="70" src={s.art.image}/>)}
 {agentName==='Voice artist'&&e?.scenes.map(s=>s.audioFile&&<audio key={s.id} controls src={'/'+s.audioFile}/>)}
 </article>}</React.Fragment>})}</div>
 <div className="summary">
 {editing&&job.movie&&!job.critic&&<button disabled={lock} className="wide" title="Review sampled frames with the selected model and check audio locally" onClick={()=>run('critique')}><Film/> Run Video Critic<ChevronRight/></button>}
 {job.critic&&<button className="wide" onClick={()=>open('critic')}><Film/>{job.critic.blocked?'Review required':'Video Critic report'} · {job.critic.issues.length} notes<ChevronRight/></button>}
 {job.error&&<p className="error">{job.error}</p>}
 {paused&&(paused.issue?<p className="error">{paused.issue}</p>:<button className="primary" disabled={lock} onClick={()=>openPaused(paused)}><Play/>{resumeLabel(paused)}</button>)}
 {auto&&!job.uploading&&!job.review&&<button className="outline" onClick={()=>act(async()=>set(await api('/hold',{id:job.id,hold:!job.hold})))}><Pause/>{job.hold?'Pause queued · Undo':'Pause before upload'}</button>}
 {job.review?.stage==='delivery'?<><p>Paused before upload. Take over to edit the finished cut manually.</p><button className="primary" onClick={()=>control('manual')}>Take over &amp; edit</button><button onClick={()=>control('resume')}>Resume Autopilot</button></>:null}
 {job.review&&job.review.stage!=='delivery'&&<button className="primary" onClick={()=>open('approval')}><ShieldCheck/> Review {job.review.stage==='script'?'script':job.review.stage==='sound'?'sound mix':job.review.stage==='repair'?'failed shot':'storyboard'}</button>}
 {running&&job.series&&<div className="flowNote">Series · episode {job.series.done+1} of {job.series.total} · {job.usage?.agentRequests||0} agent requests</div>}
 {auto&&<div className="flowNote">{job.target} · {job.privacy}<br/>{job.phase||'Starting…'}</div>}
 {job.delivery?.results?<div className="flowNote">{job.delivery.results.map(t=><p key={t.key}>{t.name} · {t.complete?'Delivered':t.error}{t.platform==='youtube'&&t.video&&<a href={'https://youtu.be/'+t.video} target="_blank" rel="noreferrer">View ↗</a>}</p>)}</div>:job.delivery&&<div className="flowNote">Delivered · {job.delivery.privacy}<a href={'https://youtu.be/'+job.delivery.video} target="_blank" rel="noreferrer">View on YouTube ↗</a></div>}

 {exportable&&e?.scenes.some(s=>s.motionCode)&&<MotionQuality disabled={lock} value={renderMode} onChange={mode=>selectMode({id:job.id,mode})}/>}
 {job.movie?<div className="exportActions"><a className="outline" download href={job.movie}><Download/> MP4</a><button className="primary" disabled={lock||!editing} onClick={()=>open('publish')}><ArrowUpRight/> Publish</button></div>:exportable?<button className="primary" title="Export and review sampled frames with the selected model" onClick={()=>run('export')} disabled={lock}><Download/> Approve preview &amp; export</button>:<button className="outline" disabled={!e} onClick={()=>open('script')}><FileText/> View script</button>}
 </div></aside> </>}
 </main>
 {panel==='launch'&&<Launch api={api} output={output} catalogue={catalogue} style={style} close={()=>open('')} connect={()=>{open('');showHub('youtube')}} start={async body=>{const j=await api('/run',body);pick(j.style);format(j.format);set(j);open('');activity(true);expand(-1)}}/>}
 {job.live&&<LiveChat key={job.id} job={job} role={chatRole} choose={chatWith} api={api} draftRef={draftRef}/>}
 {panel==='approval'&&job.review&&<Review key={job.review.token} job={job} liveButton={liveButton} chatOpen={!!chatRole} draftRef={draftRef} close={()=>open('')} submit={async body=>{set(await api('/approve',body));open('')}}/>}
 {panel==='skills'&&<Skills api={api} job={job} close={()=>open('')} adapt={c=>{change({...fresh(),scratch:{brief:c.brief,hook:c.hook.slice(0,350)}});setOutput({...defaults('short'),duration:Math.round(c.end-c.start)});start()}}/>}
 {panel&&panel!=='publish'&&panel!=='pitches'&&panel!=='skills'&&panel!=='launch'&&panel!=='approval'&&<div className="shade" onMouseDown={ev=>ev.target===ev.currentTarget&&open('')}><div className={panel==='setup'?'modal newVideo':'modal'} role="dialog">
<div className="bar"><b>{{maker:'Style Maker',critic:'Export review',history:'Production history',resume:'Resume production',script:'Scene script',setup:'New video',style:current?.name}[panel]}</b><button aria-label="Close" onClick={()=>open('')}><X/></button></div>
{panel==='maker'&&<StyleMaker api={api} config={config} saved={(item,create)=>{
 setPersonal(old=>[item,...old]);pick(item.slug);search('');group('All categories');
 if(create)useReference(item);else {view('Styles');open('style')}
}}/>}
{panel==='style'&&<><img className="poster" alt={current?.name||"Style preview"} src={style==='original'?'/pump.svg':'/poster/'+style}/>
<p>{current.group} · {current.uses?.join(' / ')||'Finance explainers'}</p>
{current.reference&&<><StyleSummary r={current.reference}/><p>{current.reference.notes}</p>
<button className="outline" onClick={()=>act(async()=>{await api('/style-maker/archive',{slug:style});setPersonal(old=>old.filter(s=>s.slug!==style));pick('original');group('All categories');open('')})}>Hide from library</button></>}
{style!=='original'&&!current.reference&&<><p>{output.animation==='spatial'?'Creative Animator uses this guide for the 3D palette, shapes, lighting and character design.':output.animation==='creative'?'Creative Animator interprets this style with custom drawing and movement code.':style==='hd-2d'?'Animated pixel actors on 3D sets with moving cameras, light and shadows.':'Full-frame illustrated layers with staged action and camera movement.'} The poster is a Lemo reference. New shots use original artwork.</p>
<a className="credit" href={'https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/'+style} target="_blank" rel="noreferrer">Lemo-Opuscar by Lemomo (LemoLab) · poster credits and terms <ArrowUpRight/></a></>}
<button className="primary" onClick={()=>current.reference?useReference(current):start()}>Use {current.name}<ChevronRight/></button></>}
{panel==='script'&&<><p>{e.disclaimer}</p>{e.scenes.map((s,i)=><article key={i}><b>{i+1} · {s.chapter} · {s.durationSec}s</b><p>{s.narration}</p></article>)}</>}
{panel==='critic'&&job.critic&&<>
 <h3>Video Critic</h3>
 {job.critic.blocked&&<p className="error">Automatic publishing stopped. Check these issues before sharing.</p>}
 {job.critic.samples&&<><p>Claude Video · {job.critic.samples} local frame samples</p>
 <a href={'/out/desk/'+job.id+'/critic/sheet.jpg'} target="_blank" rel="noreferrer"><img alt="Timestamped samples from the export" style={{width:'100%'}} src={'/out/desk/'+job.id+'/critic/sheet.jpg'}/></a></>}
 {job.critic.peak!=null&&<p>Earshot · peak {job.critic.peak} dBTP {job.critic.loudness&&' · '+job.critic.loudness.join(' to ')+' LUFS across windows of up to 15s'}</p>}
 <p>{job.critic.repair} {job.critic.summary}</p>
 {job.critic.issues.map((x,i)=><p key={i} className={x.blocking?'error':''}><b>{time(x.at)}</b> · {x.message}
 {editing&&x.role&&<button className="outline" onClick={()=>{open('');launchEditor(x.scene,'Chat',x.role,false,'Review this note at '+x.at+'s and propose a correction for this shot. '+x.message)}}>Scene {x.scene+1} · {x.role}<ChevronRight/></button>}</p>)}
 <p>Checks use sampled frames and audio measurements. Review the complete cut before sharing.</p>
 {editing&&job.movie&&<button className="wide" disabled={lock} onClick={()=>run('critique')}><RefreshCw/> Review again</button>}
 {editing&&<button className="primary" onClick={()=>{open('');launchEditor(0,'Chat','Video Critic',true)}}>Discuss this review</button>}
 </>}
 {panel==='history'&&<>
  {!!unfinished.length&&<h3>Unfinished</h3>}
  {unfinished.map(r=><button disabled={lock||!!r.issue} className="wide savedRun" key={r.id} onClick={()=>openPaused(r)}>
   <Pause/><div>{r.title}<p>{r.issue||r.completed+' of '+r.total+' shots saved · '+resumeLabel(r)}</p>
   <small>{names(r.style)} · {new Date(r.time).toLocaleString()}</small></div><ChevronRight/></button>)}
  {!!unfinished.length&&!!archive.length&&<h3>Completed</h3>}
  {!archive.length&&!unfinished.length&&<p>Saved productions will appear here.</p>}
  {archive.map(r=><button disabled={lock} className="wide" key={r.id} onClick={()=>recent(r)}><Clock3/><div>{r.title}{r.parent?' · Revision':''}<p>{r.change} {names(r.style)} · {new Date(r.time).toLocaleString()}</p></div><ChevronRight/></button>)}
 </>}
 {panel==='resume'&&paused&&<>
  <h3>{paused.title}</h3>
  <p>{names(paused.style)} · {paused.duration}s · {paused.format.replace('x',':')}</p>
  <progress className="savedProgress" aria-label="Shots saved" max={paused.total} value={paused.completed}/>
  <p>{paused.completed} of {paused.total} shots saved. {paused.voiced?'All '+paused.voiced+' voice recordings will be reused.':'The approved script will be reused.'}</p>
  <p>New generation may use AI credits. Opening this video or reviewing saved work is free.</p>
  <div className="row end"><button onClick={()=>open('')}>Stay paused</button><button className="primary" disabled={lock||!!paused.issue} onClick={resume}><Play/>{resumeLabel(paused)}</button></div>
 </>}
{panel==='setup'&&<>
 <div className="stepHead"><b>Manual</b> · Idea → Script → Storyboard → Preview → Upload</div>
 <div className="origins" role="group" aria-label="How would you like to start?">
 {origins.map(([key,name,Icon])=><button key={key} aria-pressed={key===source} onClick={()=>{
  change(d=>({...d,source:key}));
  if(key==='research'&&!draft.research)open('pitches');
 }}><Icon/><span>{name}</span></button>)}
 </div>
 {source==='template'?<div className="sources">
 <p>Choose a saved script and scene layout. The original stays unchanged.</p>
 {initial.templates.map(t=><button key={t.file} aria-pressed={file===t.file} onClick={()=>change(d=>({...d,file:t.file}))}>
 {t.poster?<img src={t.poster} alt="" width="88" height="50"/>:<Film/>}
 <span>{t.title}</span><small>{t.count} {t.count===1?'scene':'scenes'}</small>{file===t.file&&<Check/>}</button>)}
 {!initial.templates.length&&<p>No saved templates yet.</p>}
 </div>:<>
 {source==='research'&&<button className="outline browse" onClick={()=>open('pitches')}><Radar/>{idea?'Choose another suggestion':'Browse suggestions'}<ChevronRight/></button>}
 {idea&&<label>{source==='scratch'?'Your video idea':'Researcher brief'}<textarea placeholder="Enter a topic, verified numbers or story notes." maxLength={4500} value={idea.brief} onChange={ev=>editIdea({brief:ev.target.value})}/></label>}
 {idea?.brief.trim()&&<label>Opening hook · optional<textarea className="opening" placeholder="Write a hook or let the writer suggest five" maxLength={350} value={idea.hook} onChange={ev=>editIdea({hook:ev.target.value})}/></label>}
 </>}
<label>Visual style<select aria-label="Visual style" value={style} onChange={ev=>{pick(ev.target.value);match('tempo')}}>{catalogue.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
<button className="makeStyle" onClick={()=>open('maker')}><Sparkles/>Style Maker · from a reference video</button>
{current?.reference&&<details><summary>Reference measurements</summary><StyleSummary r={current.reference}/><p>{current.reference.notes}</p></details>}
{current?.reference&&source!=='template'&&<>
 <label>Reference timing<select value={styleMode} onChange={e=>match(e.target.value)}>
  <option value="look">Look only · independent timing</option>
  <option value="tempo">Adapt pacing to my story</option>
  <option value="cuts">Match {current.reference.shots} estimated shots</option>
 </select></label>
 {timingError?<p className="error">{timingError}</p>:styleMode==='cuts'&&<p>We’ll scale the detected cut lengths to your runtime. Voiceover can shift the final timing. Check the storyboard before export.</p>}
</>}
<VideoSettings value={{...output,referencePace}} onChange={setOutput} template={source==='template'}/>
<VoiceProfiles {...{api,config,voices,list,voice,select,busy}}/>
<Series api={api} settings={{...output,voice,style}} disabled={lock||!validSpec(output)} start={j=>{set(j);format(j.format);pick(j.style);open('');activity(true);expand(-1)}}/>
<p>{['creative','spatial'].includes(output.animation)||source!=='template'||style!=='original'?'The selected agent uses your brief or narration and the selected style guide. Review generated claims before publishing.':'Uses the saved script and original scene layouts.'} {voice&&'Speech synthesis may use provider credits.'}</p>
 <div className="row end"><button className="primary" disabled={lock||!ready||!!timingError||!validSpec(output)} onClick={()=>run('build')}><ShieldCheck/> {source==='template'?'Review template script':'Approve idea & prepare script'}</button></div>
</>}
</div></div>}
{error&&<button className="toast" onClick={()=>warn('')}>{error}<X/></button>}</>}
const root=createRoot(document.getElementById('root'));
api('/init').then(async initial=>{
 const id=new URLSearchParams(location.search).get('review');
 const saved=id&&initial.history.find(r=>r.id===id);
 if(saved&&initial.state.status!=='running'){
  try{
   const review=await api('/revise',{op:'recover',id});
   const episode=await api('/out/desk/'+id+'/episode.json');
   initial.state={...saved,episode,status:'done',logs:[],agents:productionTeam('skipped','Saved cut')};
   initial.review=review;
  }catch(err){console.warn(err.message)}
 }
 root.render(<App initial={initial}/>);
}).catch(e=>root.render(<p>{e.message}</p>));
