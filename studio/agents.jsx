import React,{useEffect,useState} from 'react';
import {Radar,Send,Settings2,ArrowUpRight,RefreshCw,Check,Play,LoaderCircle,X,Plus,ChevronRight} from 'lucide-react';
import {createPortal} from 'react-dom';
import './agents.css';
import {Mascot} from './Mascot';
import {Channels,Network} from './channels';
import {Destinations,InstagramConsent} from './targets';

async function call(op,b={}){
 const r=await fetch('/yt/'+op,{method:'POST',headers:{'X-Paisa':'desk'},body:JSON.stringify(b)});
 const value=await r.json();
 if(!r.ok)throw Error(value.error);return value;
}
const number=n=>n.toLocaleString('en-IN');
const date=t=>new Date(t).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const click=id=>'https://www.youtube.com/watch?v='+id;
export function Window({close,title,children,wide=false}){
 useEffect(()=>{const key=e=>{if(e.key==='Escape')close()};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)},[]);
 return createPortal(<div className="shade extra"><div className={'modal agency '+(wide?'large':'')} role="dialog" aria-label={title}>
 <div className="bar"><b><Mascot role={title}/>{title}</b><button onClick={close} title="Close agent"><X/></button></div>{children}</div></div>,document.body)
}
const periods=[[1,'Last 24 hours'],[3,'Last 3 days'],[7,'Last 7 days'],[14,'Last 14 days'],[30,'Last 30 days'],[90,'Last 90 days'],[0,'Custom dates & times']];
const localTime=t=>{
 if(!Number.isFinite(t))return '';
 const d=new Date(t);
 return new Date(t-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
const rangeText=r=>r?date(r.from)+' – '+date(r.to):'14 days · previous scan';
const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);

function WindowControl({value,change,disabled}){
 const custom=value.days===0;
 return <fieldset disabled={disabled} className="scanRange">
 <label>Upload window<select aria-label="Upload window" value={value.days} onChange={ev=>{
  const days=Number(ev.target.value),now=Date.now();
  change(days?{days}:{days:0,from:now-(value.days||7)*86400000,to:now});
 }}>{periods.map(([d,name])=><option value={d} key={d}>{name}</option>)}</select></label>
 {custom?<><div className="rangeInputs">{['from','to'].map(k=><label key={k}>{k==='from'?'From':'Through'}<input aria-label={k==='from'?'From':'Through'} type="datetime-local" value={localTime(value[k])} onChange={ev=>{
  const t=Date.parse(ev.target.value);
  change({...value,[k]:Number.isFinite(t)?t+(k==='to'?59999:0):null});
 }}/></label>)}</div>
 <small>{Intl.DateTimeFormat().resolvedOptions().timeZone} · Custom dates stay fixed on daily scans.</small></>:<small>Rolling window · updated each scan</small>}
 </fieldset>;
}
function Source({v,onTrack,blocked,onPitch}){
 const b=v.baseline;
 return <div className="source"><a href={click(v.id)} target="_blank" rel="noreferrer">
 <img loading="lazy" alt="" referrerPolicy="no-referrer" onError={ev=>ev.currentTarget.hidden=true} src={'https://i.ytimg.com/vi/'+v.id+'/mqdefault.jpg'}/>
 <div><strong>{v.title}</strong><p>{v.channel} · {Math.floor(v.seconds/60)}m {v.seconds%60}s · {date(v.date)}</p>
 <code>{number(v.views)} views · {v.recent==null?(Date.now()-Date.parse(v.date)<3600000?'Under 1 hour old':number(v.avg)+' / hr since release'):number(v.recent)+' / hr over '+v.period.toFixed(1)+'h'}</code></div><ArrowUpRight/></a>
 {b?.label?<p className="comparison"><strong className={b.label==='Outlier'?'winner':''}>{b.multiple.toFixed(2)}× · {b.label}</strong> Median {number(b.median)} views · {b.count} earlier uploads{b.early&&b.label==='Outlier'?' · Early result':''}</p>:
 b?<p>{b.multiple}× · Previous method, including this video. Scan again for a new comparison.</p>:<p>{v.baselineError||'No reliable baseline available yet.'}</p>}
 {b?.formula&&<p>yt-viral · {b.formula}</p>}
 {v.opening&&<p><strong>Opening · Gemini</strong> {v.opening}</p>}{v.problem&&<p className="error">{v.problem}</p>}
 {(onTrack||onPitch)&&<div className="pitchActions">
 {onPitch&&<button className="outline trackSource" disabled={blocked||!v.views} onClick={()=>onPitch(v.id)}>Pitch from this video</button>}
 {onTrack&&<button className="outline trackSource" disabled={blocked} onClick={()=>onTrack(v.channelId)}><Plus/> Track {v.channel}</button>}</div>}</div>
}
function UploadList({videos,blocked,track,onPitch}){
 const [sort,order]=useState(track?'best':'latest'),[limit,more]=useState(10);
 const hits=videos.filter(v=>v.baseline?.label==='Outlier');
 const sorted=sort==='latest'?[...videos].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)):
  [...(sort==='hits'?hits:videos)].sort((a,b)=>(b.baseline?.multiple??-1)-(a.baseline?.multiple??-1));
 if(!videos.length)return <p>No eligible public uploads in this window.</p>;
 return <>
 <div className="uploadsHead"><strong>{videos.length} {videos.length===1?'upload':'uploads'} · {hits.length} {hits.length===1?'outlier':'outliers'}</strong>
 <div className="pitchActions">{hits.length>0&&onPitch&&<button className="outline" disabled={blocked} onClick={()=>onPitch()}>Pitch from outliers</button>}
 <select aria-label="Filter uploads" value={sort} onChange={ev=>{order(ev.target.value);more(10)}}>
 <option value="latest">Latest first</option><option value="best">Highest multiple</option><option value="hits">Outliers only</option></select></div></div>
 {sorted.slice(0,limit).map(v=><Source key={v.id} v={v} onTrack={track?.(v)} onPitch={onPitch} blocked={blocked}/>)}
 {!sorted.length&&<p>No uploads reached 2× the channel median.</p>}
 {limit<sorted.length&&<button className="outline" onClick={()=>more(limit+10)}>Show more · {sorted.length-limit} remaining</button>}
 </>;
}
function Competitors({channels,tracking,run,blocked,period}){
 const [input,type]=useState('');
 return <>
 <form className="watchAdd" onSubmit={async ev=>{
  ev.preventDefault();
  if(input.trim()&&!blocked&&await run('track-channel',{input:input.trim()}))type('');
 }}>
 <label>Track a YouTube channel<input placeholder="@handle, channel URL or channel ID" value={input} disabled={blocked} onChange={ev=>type(ev.target.value)}/></label>
 <button className="outline" disabled={blocked||!input.trim()}><Plus/> Track</button></form>
 <p>Refresh uploads checks YouTube only. Pitch from a saved video or the strongest outliers using your AI provider. No new search or opening analysis is needed.</p>
 {tracking&&channels.length>0&&<p>Last upload check · {date(tracking.time)}<br/>{rangeText(tracking.range)}
 {changed(period,tracking.range.period)&&<strong className="mint"> · Refresh to use the selected window</strong>}</p>}
 {channels.map(c=>{
  const data=tracking?.channels.find(x=>x.id===c.id);
  return <article className="watchChannel" key={c.id}>
  <div className="uploadsHead"><a target="_blank" rel="noreferrer" href={'https://www.youtube.com/channel/'+c.id}>{data?.name||c.name} <ArrowUpRight/></a>
  <button className="outline" disabled={blocked} aria-label={'Remove '+c.name} onClick={()=>run('track-channel',{remove:c.id})}>Remove</button></div>
  {data?.error?<p className="error">{data.error}</p>:!data?<p>Refresh uploads to check this channel.</p>:<>
  {data.limited&&<p className="notice">Partial history. This channel reached the 500-upload lookup limit. Earlier videos or comparisons may be missing.</p>}
  <UploadList key={tracking.time} videos={data.videos} blocked={blocked} onPitch={videoId=>run('pitch-sources',{videoId,channelId:c.id,time:tracking.time})}/></>}
  </article>
 })}
 </>;
}
function PitchReview({result}){
 const d=result?.diagnostics;
 if(!result)return null;
 return <>
 {result.warning&&<p className="notice" role="status">{result.warning}</p>}
 {d&&<details className="pitchReview" open={!!result.warning&&!!d.rejections.length}>
  <summary>{d.drafted??0} drafted · {d.reviewed??0} reviewed · {d.accepted??0} accepted</summary>
  {d.rejections.map(({id,reason},i)=>{
   const source=result.videos.find(v=>v.id===id);
   return <p key={i}>{source&&<strong>{source.title} · </strong>}{reason}</p>
  })}
  {!d.rejections.length&&<p>{d.reviewed?'No individual drafts were rejected.':'No drafts reached the reviewer.'}</p>}
 </details>}
 </>;
}
function PitchList({result,track,blocked,locked,produce}){
 return result?.ideas.map((idea,i)=><article key={idea.topic+i} className="pitchCard">
  <code>{idea.mode==='inspired'?'ORIGINAL PREMISE':'SOURCE QUESTION'}{idea.style?' · '+idea.style:''}</code>
  <h3>{idea.topic}</h3>
  <strong>Suggested hook</strong><blockquote>{idea.hook}</blockquote>
  {idea.visual&&<p><strong>Opening shot</strong> · {idea.visual}</p>}
  {idea.pattern&&<p><strong>Storytelling pattern</strong> · {idea.pattern}</p>}
  <p>{idea.reason}</p><p><strong>Verify before scripting</strong> · {idea.verify}</p>
  <strong>{idea.mode==='inspired'?'Inspiration':'Source video'}</strong>
  {idea.ids.map(id=>{const v=result.videos.find(x=>x.id===id);return v&&<Source key={id} v={v} onTrack={track(v)} blocked={blocked}/>})}
  <button className="outline" disabled={locked} onClick={()=>produce(idea)}><Plus/> Use as production brief</button>
 </article>);
}
export function Research({close,produce,locked,style}){
 const [state,set]=useState(),[draft,edit]=useState(),[err,warn]=useState(''),[busy,wait]=useState(false),[tab,choose]=useState('Pitches');
 async function run(op,args={}){
  wait(true);warn('');
  try{
   const adding=op==='track-channel'&&args.input;
   let s;
   const preferences={...draft,style:{slug:style?.slug||'original'}};
   if(op==='scan'||op==='pitch-sources'||op==='refresh-channels'||adding)await call('configure',preferences);
   s=await call(op,op==='configure'?preferences:args);
   if(op==='pitch-sources'||op==='scan')choose('Pitches');
   if(adding){
    set(s);edit(s.settings);choose('Competitors');
    s=await call('refresh-channels');
   }
   set(s);
   if(args.remove)edit(d=>({...d,channels:s.settings.channels}));
   else edit(s.settings);
   return true;
  }catch(e){warn(e.message);return false}finally{wait(false)}
 }
 useEffect(()=>{run('research')},[]);
 useEffect(()=>{
  if(!state?.work)return;
  let live=true;
  const timer=setInterval(()=>call('research').then(s=>{if(live)set(s)}).catch(e=>{if(live)warn(e.message)}),2200);
  return ()=>{live=false;clearInterval(timer)}
 },[!!state?.work]);
 const r=state?.report,blocked=busy||!!state?.work;
 const vids=r?.top?.map(id=>r.videos.find(v=>v.id===id)).filter(Boolean)||[];
 const tracking=tab==='Competitors',manual=state?.manual;
 const lists=[manual,r].filter(Boolean).sort((a,b)=>b.time-a.time);
 const context={track:v=>draft.channels.some(c=>c.id===v.channelId)?null:input=>run('track-channel',{input}),blocked,locked,produce};
 const track=context.track;
 return <Window title="Researcher" close={close} wide>
 {err&&<p className="error" role="alert">{err}</p>}
 {draft&&<>
 <div className="stats"><span><Radar/> {r?.videos.length||0} videos in last scan</span><span>{vids.filter(v=>v.opening).length} openings analyzed</span><span>{state.settings.auto?'Daily scan on':'Manual scans'}</span></div>
 <WindowControl value={draft.period} change={period=>edit({...draft,period})} disabled={blocked}/>
 <div className="tabs researchTabs">{['Pitches','Source videos','Competitors','Scan settings'].map(t=><button key={t} className={tab===t?'on':''} onClick={()=>choose(t)}>{t}</button>)}</div>
 <div className="pitchOptions">
  <span>Animation style<strong>{style?.name||'Sun Original'}</strong></span>
  <label>Pitch direction<select value={draft.mode} disabled={blocked} onChange={e=>edit({...draft,mode:e.target.value})}>
   <option value="inspired">Original premise</option><option value="source">Same question</option>
  </select></label>
  <label>Pitch language<select value={draft.language} disabled={blocked} onChange={e=>edit({...draft,language:e.target.value})}>
   {['Roman Hinglish','English','Hindi'].map(language=><option key={language}>{language}</option>)}
  </select></label>
 </div>
 {state.work&&<p role="status" className="working"><LoaderCircle className="spin"/>{state.work}</p>}
 {busy&&!state.work&&<p className="working"><LoaderCircle className="spin"/>Checking settings and channels…</p>}
 {state.error&&<p className="error" role="alert">{state.error}</p>}
 {tab==='Scan settings'?<fieldset disabled={blocked}>
 <label>Search topics · up to five, separated by commas<textarea maxLength={220} value={draft.query} onChange={e=>edit({...draft,query:e.target.value})}/></label>
 <label className="line"><input type="checkbox" checked={draft.auto} onChange={e=>edit({...draft,auto:e.target.checked})}/> Run every 24 hours while the studio server is running</label>
 <label className="line"><input type="checkbox" checked={draft.inspect} onChange={e=>edit({...draft,inspect:e.target.checked})}/> Analyze up to three public openings via Gemini per scan</label>
 <p>Original premise borrows a storytelling technique for a new subject. Same question keeps the subject and question from the source. Select a style in Studio before scanning. Full scans use YouTube quota and your selected AI provider. Gemini may charge for opening analysis. Refreshing competitor uploads alone uses only YouTube quota. Missed daily scans run on restart.</p>
 <p>YouTube key {state.key?'available':'missing'} · Gemini key {state.gemini?'available':'missing'}</p>
 <button className="outline" disabled={blocked} onClick={()=>run('configure')}><Check/> Save settings</button></fieldset>:<>
 {tracking?<Competitors channels={draft.channels} tracking={state.tracking} run={run} period={draft.period} blocked={blocked}/>:<>
 {tab==='Pitches'?<>
  <p>{draft.mode==='source'?'Keep the source subject and question. Tell it from a different angle.':'Use a storytelling pattern from the source to create a different story.'} Views suggest interest. Verify facts separately.</p>
  {!lists.length&&<p>Scan for ideas or pick a saved upload in Competitors.</p>}
  {lists.map(list=><section key={list===r?'scan':'manual'}>
   <h3>{list===r?'Topic scan':'Selected uploads · '+list.source}</h3>
   <p>{date(list.time)} · {list===r?list.query:'Recent picks, newest first'}{list.style?' · '+list.style.name:''}</p>
   {list===r&&r.needsRefresh&&<p className="notice">This scan used earlier settings. Scan again or choose a saved video to pitch with your current settings.</p>}
   <PitchReview result={list}/>
   {list===r&&!r.ideas.length&&vids.some(v=>v.baseline?.label==='Outlier')&&
    <button className="outline" disabled={blocked} onClick={()=>run('pitch-sources',{time:r.time})}>Pitch from saved outliers</button>}
   <PitchList result={list} {...context}/>
  </section>)}
 </>:<>
  <p>{r?'Last scan · '+rangeText(r.range):'No completed scan yet.'}<br/>{r?.query}</p>
  {r&&(r.needsRefresh||changed(draft.period,r.range?.period)||draft.query!==r.query)&&<p className="notice">These are saved results. Scan now to update the sources.</p>}
  {r?.version===2&&<p>{r.newChannels} new channels · {r.baselineWarning||(r.compared||0)+' channel comparisons'} · Only videos marked “Opening · Gemini” include footage analysis.</p>}
  <UploadList videos={vids} track={track} blocked={blocked} onPitch={videoId=>run('pitch-sources',{videoId,time:r.time})}/>
 </>}
 </>}
 </>}
 <div className="footer researchFoot"><details><summary>How outliers work</summary><p>An outlier has at least twice the median views of 4–10 earlier videos from that channel, between half and twice its length. The video itself is excluded. The median can use uploads before the selected window.</p>
 <p>Above usual starts at 1.25×. Below usual means under 0.75×. Give new videos 24 hours before judging a slow start. The score uses current public view totals. Older uploads have had longer to gain views.</p></details>
 <div className="row">{tracking&&<button className="outline" disabled={blocked||!draft.channels.length} onClick={()=>run('refresh-channels')}>Refresh uploads</button>}
 <button className="primary" disabled={blocked} onClick={()=>run('scan')}><RefreshCw/> Scan now</button></div></div></>}
 </Window>
}
const loginHints={codex:'codex login',claude:'claude auth login',opencode:'opencode auth login'};
function AgentSettings({close,saved}){
 const [state,set]=useState(),[form,edit]=useState({}),[busy,wait]=useState(false),[err,warn]=useState(''),[note,tell]=useState('');
 async function action(op){
  wait(true);warn('');tell('');
  try{
   const r=await fetch('/provider',{method:'POST',headers:{'X-Paisa':'desk'},body:JSON.stringify({...form,op})});
   const data=await r.json();if(!r.ok)throw Error(data.error);
   if(op==='test')tell(data.label+' returned a valid test response.');
   else{set(data);edit({id:data.id,model:data.model});if(op==='save'){saved(data.label);tell('Saved for future agent requests.')}}
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 useEffect(()=>{action('status')},[]);
 const current=state?.choices.find(x=>x.id===form.id);
 return <Window title="Agent settings" close={close}>
 <p>Choose the local CLI for research, writing, animation, chat, reviews and publishing copy. Each CLI uses its own login and billing.</p>
 <fieldset disabled={busy}>
 {state?.choices.map(c=><button key={c.id} className={'choice '+(form.id===c.id?'chosen':'')} onClick={()=>{edit({id:c.id,model:c.id===state.id?state.model:''});tell('');warn('')}}>
 {form.id===c.id?<Check/>:<ChevronRight/>}{c.label}<small style={{marginLeft:'auto'}}>{c.installed?'Installed':'Missing'}{state.id===c.id?' · Current':''}</small></button>)}
 {current&&<>
 <p>Sign in from a terminal on this computer, then test the connection.</p><code>{loginHints[current.id]}</code>
 <label>Model ID · optional<input value={form.model||''} placeholder={form.id==='opencode'?'provider/model':'CLI default'} onChange={ev=>{edit({...form,model:ev.target.value});tell('')}}/></label>
 <p>Choose a model with image input for animation and frame review. Test sends a short text request and may use credits. Project material goes to the selected provider. Narration and Gemini keep their own settings.</p></>}
 </fieldset>
 {err&&<p className="error" role="alert">{err}</p>}{note&&<p className="notice" role="status">{note}</p>}
 <div className="footer"><button className="outline" disabled={busy} onClick={()=>action('status')}>Rescan</button>
 <button disabled={busy||!current?.installed} onClick={()=>action('test')}>Test connection</button>
 <button className="primary" disabled={busy||!current?.installed} onClick={()=>action('save')}>{busy?'Working…':'Use provider'}</button></div>
 </Window>;
}
export function StudioTools({current,open,locked,provider}){
 const [active,setProvider]=useState(provider);
 const [accounts,update]=useState([]);
 const refresh=()=>call('account').then(a=>update(a.destinations)).catch(()=>{});
 useEffect(()=>{refresh();window.addEventListener('focus',refresh);return ()=>window.removeEventListener('focus',refresh)},[current]);
 const close=()=>open('');
 return <>
 <nav className="studioTools" aria-label="Studio connections">
  <button className="providerLink" onClick={()=>open('provider')}><Settings2/>Agent settings <span>{active}</span></button>
  {['youtube','instagram'].map(name=>{
   const count=accounts.filter(d=>d.platform===name).length;
   const platform=name==='youtube'?'YouTube':'Instagram';
   return <button key={name} onClick={()=>open(name)} aria-label={platform} title={count?count+' connected · Manage '+platform:'Connect '+platform}>
    <Network name={name}/>{platform}{count?<span className="accountCount">{count}</span>:<Plus/>}
   </button>
  })}
 </nav>
 {current==='provider'?<AgentSettings close={close} saved={setProvider}/>:current?<Window title="Connected channels" close={close}>
  <Channels call={call} initial={current} disabled={locked} change={a=>update(a.destinations)}/>
 </Window>:null}
 </>;
}
function Publisher({close,job,archive,restore,locked}){
 const id=job.status==='done'&&job.id;
 const [a,account]=useState(),[p,set]=useState(),[d,edit]=useState(),[err,warn]=useState(''),[busy,wait]=useState(false),[review,approve]=useState(false),[ack,acknowledge]=useState('');
 const [keys,select]=useState([]),[caption,write]=useState(null),[consent,accept]=useState(false);
 const [reelTime,setReelTime]=useState(null);
 const targets=(a?.destinations||[]).filter(t=>keys.includes(t.key)&&!t.readOnly&&!p?.deliveries?.some(r=>r.key===t.key&&(r.complete||r.canCheck)));
 const yt=targets.some(t=>t.platform==='youtube'),ig=targets.some(t=>t.platform==='instagram');
 const destinations=targets.map(t=>t.key);
 const canSchedule=ig&&targets.every(t=>t.platform!=='instagram'||t.provider==='zernio');
 const scheduled=canSchedule&&reelTime!==null;
 const future=!scheduled||Date.parse(reelTime)>Date.now()+60000;
 const pendingCaption=p?.deliveries?.find(r=>!r.complete&&r.caption&&destinations.includes(r.key))?.caption;
 const reelText=pendingCaption??caption??(d?.description||'').split(/\n\n0:00/)[0].slice(0,2200);
 const [manage,viewChannels]=useState(false);
 const flagged=job.critic?.blocked&&ack!==id;
 const refresh=()=>call('account').then(data=>{account(data);approve(false);accept(false);select(ks=>ks.filter(k=>data.destinations.some(t=>t.key===k)))}).catch(e=>warn(e.message));
 async function run(op,key){
  warn('');wait(true);
  try{
   const res=await call(op,{id,key,draft:d,revision:d?.revision,destinations,instagramNow:consent&&!scheduled,
    reelWhen:scheduled&&reelTime?new Date(reelTime).toISOString():undefined,confirmReelSchedule:scheduled&&consent,
    caption:reelText,confirm:op==='publish'&&review,acknowledgeCritic:!!id&&ack===id});
   set(res);if(!res.working&&!res.error||!d)edit(res.draft);
   if(op!=='status')approve(false);
   if(op==='publish')accept(false);
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 useEffect(()=>{refresh();if(id)run('status')},[id]);
 useEffect(()=>{
  if(!p?.working&&!a?.waiting&&!a?.meta?.waiting)return;
  const t=setInterval(()=>{if(a?.waiting||a?.meta?.waiting)refresh();if(p?.working)run('status')},1600);
  return ()=>clearInterval(t)
 },[!!p?.working,!!a?.waiting,!!a?.meta?.waiting]);
 const change=(k,v)=>{edit({...d,[k]:v});approve(false)};
 const field=k=>({value:d[k],onChange:e=>change(k,e.target.value)});
 const saved=d?.revision&&d?.cover&&JSON.stringify(p.draft)===JSON.stringify(d);
 const blocked=busy||!!p?.working||locked;
 const cover='/out/desk/'+id+'/cover.jpg?v='+d?.cover;
 const label=d?.privacy==='schedule'?'Schedule release':d?.privacy==='public'?'Publish publicly':'Upload '+d?.privacy;
 if(manage)return <Window title="Connected channels" close={()=>{viewChannels(false);refresh();if(id)run('status');window.dispatchEvent(new Event('focus'))}}>
  <Channels call={call} disabled={blocked||review}/>
 </Window>;
 return <Window title="Publisher" close={close} wide>
 <button className="channelsLink" disabled={blocked||review} onClick={()=>viewChannels(true)}><Network name="youtube"/><Network name="instagram"/> Manage channels <ChevronRight/></button>
 {err&&<p className="error">{err}</p>}
 {id&&<Destinations accounts={a?.destinations} keys={keys} receipts={p?.deliveries} disabled={blocked||review} checkStatus={key=>run('zernio-check',key)} change={next=>{select(next);accept(false);setReelTime(null)}}/>}
 {!id?<><p>Choose a saved cut to prepare a post. Upload is available once you export the MP4.</p>
 {archive.map(item=><button key={item.id} className="wide" disabled={locked} onClick={()=>restore(item)}><Play/><div>{item.title}<p>{item.movie?'MP4':'Preview'} · {date(item.time)}</p></div><ChevronRight/></button>)}</>:<>
 <div className="bar"><strong>{job.episode.title}</strong><small>{job.format} · {job.movie?'MP4':'Preview'}</small></div>
 {job.movie&&<video controls preload="metadata" src={job.movie} poster={d?.cover?cover:undefined}/>}
 {p?.working&&<p className="working"><LoaderCircle className="spin"/>{p.working}</p>}
 {ig&&d&&<><label>Instagram caption · {reelText.length}/2200<textarea rows={4} maxLength={2200} value={reelText} disabled={blocked||review||!!pendingCaption} onChange={e=>write(e.target.value)}/></label>
 {pendingCaption&&<p>Resuming with the original caption.</p>}
 {canSchedule&&<label>Reel release<select disabled={blocked||review} value={scheduled?'schedule':'now'} onChange={e=>{setReelTime(e.target.value==='now'?null:'');accept(false)}}>
  <option value="now">Public now</option><option value="schedule">Schedule with Zernio</option></select></label>}
 {scheduled&&<label>Reel time · {Intl.DateTimeFormat().resolvedOptions().timeZone}<input type="datetime-local" disabled={blocked||review} value={reelTime} onChange={e=>{setReelTime(e.target.value);accept(false)}}/>{!future&&<small>Choose a time at least one minute ahead.</small>}</label>}
 <InstagramConsent checked={consent} change={accept} disabled={blocked||review||!future} scheduled={scheduled}/></>}
 {d&&(yt||!ig)&&<>
 <h3>YouTube package</h3>
 {d.cover&&<a href={cover} download="thumbnail.jpg"><img className="cover" src={cover} alt="Download thumbnail"/></a>}

 {!p.started&&!review&&<button className="outline" disabled={blocked} onClick={()=>run('package')}><RefreshCw/> {d.cover?'Regenerate SEO package':'Generate SEO package'}</button>}
 <p>Your agent drafts ten titles. With yt-package installed, the studio scores them against the thumbnail and shows the top three. Scores use English patterns.</p>
 {d.analysis&&<p className="notice">{d.analysis.skills.join(' · ')}{d.analysis.chapters!=null&&' · '+d.analysis.chapters+' chapter markers in draft'}
 {d.title===p.draft.title&&d.description===p.draft.description&&d.analysis.checks?.length>0&&<><br/>Exact query matches in the title and opening lines · {d.analysis.checks.map(x=>(x.matched?'✓ ':'– ')+x.query).join(' · ')}</>}</p>}
 <fieldset disabled={blocked||p.started||review}>
 {d.options.map(t=><button key={t} className={'choice '+(d.title===t?'chosen':'')} onClick={()=>change('title',t)}>{d.title===t&&<Check/>}{t}{d.analysis?.headline===d.headline&&<small style={{marginLeft:'auto'}}>{d.analysis.scores.find(s=>s.title===t)?.score==null?'Unscored':d.analysis.scores.find(s=>s.title===t).score+' / 100'}</small>}</button>)}
 {d.analysis?.headline===d.headline&&d.analysis.scores.find(s=>s.title===d.title)?.issues.map(([k,msg])=><p key={k}>{msg}</p>)}
 <label>Title · {d.title.length}/100<input maxLength={100} {...field('title')}/></label>
 <label>Description<textarea rows={6} {...field('description')}/></label>
 <label>Tags · comma separated<textarea {...field('tags')}/></label>
 <div className="pair"><label>Thumbnail headline<input maxLength={48} {...field('headline')}/></label>
 <label>Artwork<select value={d.scene} onChange={e=>change('scene',Number(e.target.value))}>{job.episode.scenes.map((s,i)=><option key={i} value={i}>{s.chapter}</option>)}</select></label></div>
 <label className="line"><input type="checkbox" checked={!!d.skipCover} onChange={e=>change('skipCover',e.target.checked)}/> Keep YouTube’s thumbnail instead</label>
 {job.format==='9x16'&&<p>For Shorts, YouTube may use a frame from the video instead of the custom thumbnail.</p>}
 <div className="pair"><label>Category<select {...field('category')}><option value="27">Education</option><option value="22">People & Blogs</option><option value="25">News & Politics</option><option value="28">Science & Technology</option><option value="24">Entertainment</option></select></label>
 <label>Metadata language<select {...field('language')}><option value="hi">Hindi</option><option value="en-IN">English (India)</option><option value="en">English</option></select></label></div>
 <div className="pair"><label>Made for kids?<select {...field('kids')}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label>
 <label>Realistic altered or synthetic media?<select {...field('synthetic')}><option value="">Choose</option><option value="no">No</option><option value="yes">Yes</option></select></label></div>
 <label>Visibility<select {...field('privacy')}><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public now</option><option value="schedule">Schedule public release</option></select></label>
 {d.privacy==='schedule'&&<label>Publish time · {Intl.DateTimeFormat().resolvedOptions().timeZone}<input type="datetime-local" {...field('when')}/></label>}
 </fieldset>
 {!p.started&&!review&&<button className="outline" disabled={blocked} onClick={()=>run('save')}><Check/> Save & render thumbnail</button>}
 </>}
 {!p?.ready&&<p className="notice">Export the MP4 before publishing.</p>}
 {p?.error&&<p className="error" role="alert">{p.error}</p>}
 </>}
 {job.critic?.blocked&&<><p className="error">Video Critic flagged this export</p>
 {job.critic.issues.filter(x=>x.blocking).map((x,i)=><p key={i}>{x.at}s · {x.message}</p>)}
 <label className="line"><input type="checkbox" checked={ack===id} onChange={ev=>acknowledge(ev.target.checked?id:'')}/> I reviewed these warnings and want to proceed manually</label></>}
 {p?.ready&&d&&targets.length>0&&<div className="footer multiReview">
 {review?<><div><strong>Confirm {targets.length} destination{targets.length===1?'':'s'}</strong>
 {targets.map(t=><p key={t.key}>{t.platform==='youtube'?label:scheduled?'Public Reel · '+new Date(reelTime).toLocaleString():'Public Reel now'} · {t.name} · {t.provider==='zernio'?'Zernio':'Direct'} · {t.id}</p>)}
 {yt&&<p>{d.title} {d.privacy==='schedule'&&new Date(d.when).toLocaleString()} · {d.skipCover?'Default thumbnail':'Custom thumbnail'}</p>}</div>
 <div className="row"><button onClick={()=>approve(false)}>Back</button><button className="primary" disabled={blocked||flagged} onClick={()=>run('publish')}><Send/> Confirm delivery</button></div></>:<>
 {yt&&!saved&&<p>Save your YouTube package before review.</p>}
 <button disabled={blocked||flagged||!future||(yt&&(!saved||!d.kids||!d.synthetic||(d.privacy==='schedule'&&!d.when)))||(ig&&(!consent||!reelText.trim()))} onClick={()=>approve(true)} className="primary">Review delivery</button></>}
 </div>}
 </Window>
}
export function Agents({job,archive,restore,produce,locked,style}){
 const [which,open]=useState(''),[data,set]=useState({});
 useEffect(()=>{
  const update=()=>fetch('/agents').then(r=>r.json()).then(set).catch(()=>{});
  update();const t=setInterval(update,which?2200:8000);return ()=>clearInterval(t)
 },[which]);
 const close=()=>open('');
 return <>
 <div className="extras">
 <button onClick={()=>open('research')}><Mascot role="Researcher" active={!!data.working}/><div>Researcher<span>{data.working||data.error||(data.count?data.count+' pitches · '+(data.auto?'Daily':'Manual'):'Topic discovery')}</span></div><ChevronRight/></button>
 <button onClick={()=>open('publish')}><Mascot role="Publisher" active={!!data.publishing}/><div>Publisher<span>{data.publishing||(job.movie?'Package MP4':'SEO & delivery')}</span></div><ChevronRight/></button>
 </div>
 {which==='research'&&<Research style={style} close={close} locked={locked} produce={idea=>{close();produce(idea)}}/>}
 {which==='publish'&&<Publisher key={job.id} close={close} job={job} archive={archive} restore={restore} locked={locked}/>}
 </>
}
