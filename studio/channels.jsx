import React,{useState,useEffect} from 'react';
import {ArrowUpRight,ArrowLeft,Check,Copy,LoaderCircle,Plus,Settings2,Upload,Unplug,LockKeyhole,RefreshCw,Zap} from 'lucide-react';

export function Network({name}){
 return name==='youtube'?<svg className="network" aria-hidden="true" viewBox="0 0 24 24"><rect x="0" y="4" width="24" height="16" rx="5" fill="#ff323e"/><path fill="white" d="M10 8v8l7-4z"/></svg>:
 <svg className="network" aria-hidden="true" viewBox="0 0 24 24"><defs><linearGradient id="igColor" x1=".05" y1="1" x2=".8" y2="0"><stop stopColor="#ffca4d"/><stop offset=".42" stopColor="#ff4057"/><stop offset=".75" stopColor="#d42fac"/><stop offset="1" stopColor="#8053fa"/></linearGradient></defs><rect x="1" y="1" width="22" height="22" rx="6" fill="url(#igColor)"/><g stroke="white" fill="none" strokeWidth="1.6"><rect x="5" y="5" width="14" height="14" rx="4.5"/><circle cx="12" cy="12" r="3.4"/></g><circle cx="16.3" cy="7.8" r="1" fill="white"/></svg>
}
const names={youtube:'YouTube',instagram:'Instagram'};
function QuickSetup({back,submit,pending,replace}){
 const [key,type]=useState('');
 return <form className="appSetup quickSetup" onSubmit={ev=>{
  ev.preventDefault();
  if(!pending&&key.trim())submit('zernio-save',{key:key.trim()});
 }}>
  <button type="button" disabled={pending} onClick={back}><ArrowLeft/> All channels</button>
  <h2><Zap/> Quick Connect</h2>
  <ol>
   <li><a target="_blank" rel="noreferrer" href="https://zernio.com/signup">Sign up for Zernio <ArrowUpRight/></a> or open your <a target="_blank" rel="noreferrer" href="https://zernio.com/dashboard">dashboard <ArrowUpRight/></a>.</li>
   <li>Choose <strong>Connections → New Connection</strong>. Add YouTube or an Instagram Creator or Business account. Use Instagram Login to skip the Facebook Page.</li>
   <li><a target="_blank" rel="noreferrer" href="https://zernio.com/dashboard/api-keys">Create an API key <ArrowUpRight/></a> with workspace access to Accounts, Billing and Publishing. Allow writing posts.</li>
  </ol>
  <p className="notice">Check your <a href="https://zernio.com/pricing" target="_blank" rel="noreferrer">free allowance</a> before connecting. Keep the workspace to two channels total. Stop if asked for payment.</p>
  <fieldset disabled={pending}>
   <label>Zernio API key<input required type="password" autoComplete="off" maxLength={1024} value={key} placeholder="Paste your key" onChange={e=>type(e.target.value)}/></label>
   <p className="vaultNote"><LockKeyhole/> Sun Studio encrypts the key on this PC. Import only reads channel and billing details. If the free allowance is unclear, channels stay read-only.</p>
   <button className="primary" disabled={pending||!key.trim()}>{pending?<LoaderCircle className="spin"/>:<Check/>}{pending?'Checking workspace…':replace?'Verify & replace key':'Verify & import channels'}</button>
  </fieldset>
 </form>
}

function QuickConnect({a,submit,go,disabled,remove,ask}){
 const info=a.zernio;
 const channels=a.destinations.filter(d=>d.provider==='zernio');
 const configured=info?.configured;
 const panel=React.useRef(null);
 useEffect(()=>{
  if(info?.publishingIssue)panel.current?.closest('[role="dialog"]')?.scrollTo({top:0});
 },[info?.checkedAt]);
 return <fieldset ref={panel} className="channelCard quickConnect" disabled={disabled}>
  <div className="channelHeading">
   <div className="quickMark"><Zap/></div>
   <div><strong>Quick Connect</strong><small>Via Zernio · Instagram &amp; YouTube</small></div>
   {configured&&(info.publishingIssue?<span className="readOnlyBadge">Read-only</span>:<span className="linked"><Check/> {info.count} / 2 used</span>)}
  </div>
  {configured?<>{info.publishingIssue&&<p role="status" className="notice"><strong>Publishing paused.</strong> {info.publishingIssue}</p>}
  {channels.map(d=><div key={d.key} className="linkedAccount">
   <Network name={d.platform}/><div><strong>{d.name}</strong><small>{names[d.platform]} · Zernio</small></div>
  </div>)}
  {!channels.length&&<p role="status">No active Instagram or YouTube channels. Reconnect them on Zernio, then refresh.</p>}
  <p>Checked {new Date(info.checkedAt).toLocaleString()}. {!info.publishingIssue&&info.count===2?'Avoid adding more accounts. ':''}<a target="_blank" rel="noreferrer" href="https://zernio.com/dashboard">Manage in Zernio <ArrowUpRight/></a></p>
  {remove==='zernio'?<>
   <p>Forget the key and imported channels on this computer? Scheduled posts remain in Zernio.</p>
   <div className="channelActions"><button onClick={()=>ask('')}>Cancel</button><button onClick={()=>submit('zernio-remove',{})}>Remove from Sun Studio</button></div>
  </>:<div className="channelActions">
   <button onClick={()=>ask('zernio')}>Disconnect</button>
   <button onClick={()=>go('zernio')}>Replace key</button>
   <button className="outline" onClick={()=>submit('zernio-sync',{})}><RefreshCw/> Refresh channels</button>
  </div>}
  </>:<>
   <p>Import channels with one API key. Publish with up to two accounts under the free allowance.</p>
   <button className="primary" onClick={()=>go('zernio')}><Plus/> Connect with Zernio</button>
  </>}
 </fieldset>
}
function AppSetup({platform,back,submit,redirect,pending}){
 const yt=platform==='youtube';
 const [id,setId]=useState(''),[secret,setSecret]=useState(''),[configId,setConfig]=useState(''),[token,setToken]=useState(''),[importing,mode]=useState(false),[err,warn]=useState(''),[copied,copy]=useState(false);
 async function load(ev){
  const file=ev.target.files[0];if(!file)return;
  try{
   if(file.size>32000)throw Error();
   const {installed}=JSON.parse(await file.text());
   if(!installed?.client_id||!installed.client_secret)throw Error();
   setId(installed.client_id);setSecret(installed.client_secret);warn('');
  }catch{warn('Choose the Desktop app JSON downloaded from Google Cloud.')}
  ev.target.value='';
 }
 return <form className="appSetup" onSubmit={ev=>{ev.preventDefault();submit(importing?'import-meta':'setup-app',importing?{token}:{platform,id,secret,configId})}}>
 <button type="button" onClick={back}><ArrowLeft/> All channels</button>
 <h2><Network name={platform}/> Set up {names[platform]}</h2>
 {!yt&&<div className="tabs">{['Meta app','Access token'].map((t,i)=><button key={t} type="button" className={!!i===importing?'on':''} onClick={()=>mode(!!i)}>{t}</button>)}</div>}
 <fieldset disabled={pending}>
 {importing?<><p>Use a Meta user access token from your own app. Sun Studio will find the professional Instagram accounts linked to the Pages you manage.</p>
 <label>Meta user access token<input required type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)}/></label></>:<>
 <ol>{yt?<><li><a target="_blank" rel="noreferrer" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">Enable YouTube Data API v3 <ArrowUpRight/></a> in your Google Cloud project.</li>
 <li>Configure the consent screen. In <a target="_blank" rel="noreferrer" href="https://console.cloud.google.com/auth/clients">Google Auth Platform <ArrowUpRight/></a> create a <strong>Desktop app</strong> OAuth client and download the JSON.</li>
 <li>Import the file below or enter the client details.</li></>:<>
 <li>Link your Instagram Business or Creator account to a Facebook Page you manage.</li>
 <li>Open <a target="_blank" rel="noreferrer" href="https://developers.facebook.com/apps/">Meta for Developers <ArrowUpRight/></a> and configure Instagram with Facebook Login.</li>
 <li>Add this exact redirect URL to your login settings.</li></>}</ol>
 {yt?<label className="jsonLoad"><Upload/> Import Google JSON<input type="file" accept=".json,application/json" onChange={load}/></label>:
 <div className="redirectLine"><code>{redirect}</code><button type="button" aria-label="Copy redirect URL" onClick={async()=>{try{await navigator.clipboard.writeText(redirect);copy(true)}catch{warn('Select and copy the URL above.')}}}>{copied?<Check/>:<Copy/>}</button></div>}
 <label>{yt?'Client ID':'Meta app ID'}<input autoComplete="off" required value={id} onChange={e=>setId(e.target.value)}/></label>
 <label>{yt?'Client secret':'Meta app secret'}<input autoComplete="off" required type="password" value={secret} onChange={e=>setSecret(e.target.value)}/></label>
 {!yt&&<label>Login configuration ID · optional<input value={configId} onChange={e=>setConfig(e.target.value)}/></label>}</>}
 {!yt&&<details><summary>Required Meta permissions</summary><p>pages_show_list, pages_read_engagement, instagram_basic and instagram_content_publish</p></details>}
 <p className="vaultNote"><LockKeyhole/> Secrets are encrypted locally for your Windows user.</p>
 {err&&<p role="alert" className="error">{err}</p>}
 <button className="primary" disabled={pending}>{pending?<LoaderCircle className="spin"/>:<Check/>}{importing?'Connect Instagram accounts':'Save setup'}</button>
 </fieldset></form>;
}

export function Channels({call,initial,change,disabled}){
 const [a,set]=useState(),[setup,show]=useState(''),[busy,wait]=useState(false),[err,warn]=useState(''),[client,choose]=useState(''),[note,tell]=useState(''),[remove,ask]=useState('');
 const apply=data=>{set(data);change?.(data)};
 const refresh=()=>call('account',{refreshNames:true}).then(apply).catch(e=>warn(e.message));
 useEffect(()=>{refresh()},[]);
 const waiting=a?.waiting||a?.meta.waiting;
 useEffect(()=>{if(waiting){const t=setInterval(refresh,1600);return ()=>clearInterval(t)}},[!!waiting]);
 const go=platform=>{warn('');tell('');ask('');show(platform)};
 async function submit(op,body){
  warn('');wait(true);
  try{
   const data=await call(op,body);apply(data);show('');ask('');
   if(op.startsWith('zernio-'))tell(op==='zernio-remove'?'Zernio disconnected on this computer.':
    data.zernio?.publishingIssue||!data.destinations.some(d=>d.provider==='zernio')?'':'Zernio channels refreshed. Select them in Publisher or Autopilot.');
   if(op==='setup-app'){
    if(body.platform==='youtube')choose(body.id.trim());
    tell('Setup saved. Select Connect '+names[body.platform]+' to sign in.');
   }
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 async function signIn(yt){
  const tab=window.open('about:blank','_blank');
  try{
   wait(true);warn('');tell('');
   if(!tab)throw Error('Allow pop-ups for Sun Studio and try again.');
   tab.opener=null;
   const {url}=await call(yt?'connect':'connect-meta',yt?{client:client||a.clients[0].id}:{});
   tab.location.replace(url);await refresh();
  }catch(e){tab?.close();warn(e.message)}finally{wait(false)}
 }
 return <div className="channelHub">
 {!a&&!err&&<p>Reading connected accounts…</p>}
 {a&&(setup==='zernio'?<QuickSetup back={()=>go('')} submit={submit} pending={busy||disabled} replace={a.zernio?.configured}/>:setup?<AppSetup key={setup} platform={setup} submit={submit} pending={busy||disabled} redirect={a.meta.redirect} back={()=>go('')}/>:<>
 {note&&<p role="status" className="notice">{note}</p>}
 {disabled&&<p className="notice">Finish the current task to change accounts.</p>}
 <QuickConnect a={a} disabled={disabled||busy||waiting} {...{submit,go,remove,ask}}/>
 <h3 className="directTitle">Direct Connect</h3>
 {(initial==='instagram'?['instagram','youtube']:['youtube','instagram']).map(platform=>{
  const yt=platform==='youtube',name=names[platform],configured=yt?!!a.clients.length:a.meta.configured;
  const attached=a.destinations.filter(d=>d.platform===platform&&d.provider!=='zernio'),pending=yt?a.waiting:a.meta.waiting;
  return <fieldset key={platform} className="channelCard" disabled={disabled||busy||waiting}>
  <div className="channelHeading"><Network name={platform}/><div><strong>{name}</strong><small>{yt?'Videos and Shorts':'Reels · Business or Creator'}</small></div>
  {attached.length>0&&<span className="linked"><Check/> {attached.length} connected</span>}</div>
  {attached.map(d=><div key={d.key} className="linkedAccount"><div><strong>{d.name}</strong><small>{d.handle||d.id}</small></div>
   {remove===d.key?<><button onClick={()=>ask('')}>Cancel</button><button className="disconnect" onClick={()=>submit('disconnect',{key:d.key})}>Disconnect</button></>:<button aria-label={'Disconnect '+d.name} title="Disconnect" onClick={()=>ask(d.key)}><Unplug/></button>}</div>)}
  {configured&&yt&&<label>OAuth client<select value={client||a.clients[0].id} onChange={e=>choose(e.target.value)}>{a.clients.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
  {!configured&&<p>{yt?'One-time setup with your Google Cloud credentials.':'Use your Meta app or import a token for linked Facebook Pages.'}</p>}
  {(yt?a.notice:a.meta.notice)&&<p role="status">{yt?a.notice:a.meta.notice}</p>}
  <div className="channelActions">
   {configured&&<button className="outline" onClick={()=>go(platform)}><Settings2/> App setup</button>}
   <button className="primary" onClick={()=>configured?signIn(yt):go(platform)}>{pending?<LoaderCircle className="spin"/>:<Plus/>}{pending?'Waiting for sign-in':configured?attached.length?'Add another '+name:'Connect '+name:'Set up '+name}</button></div>
  </fieldset>
 })}
 </>)}
 {err&&<p role="alert" className="error">{err}</p>}
 </div>;
}
