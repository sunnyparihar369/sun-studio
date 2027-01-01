import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight,ChevronDown,Download,LoaderCircle,RefreshCw,X} from 'lucide-react';
import './updates.css';

export function Updates({api,locked}){
 const [data,set]=useState(),[open,show]=useState(false),[pending,wait]=useState(''),[error,warn]=useState('');
 const dialog=useRef(null),trigger=useRef(null);
 async function act(op,extra={}){
  wait(op);warn('');
  try{
   const next=await api('/updates',{op,tag:data?.release?.tag,...extra});
   set(next);
   if(['skip','later','dismiss'].includes(op))show(false);
   if(op==='install')show(true);
  }catch(e){warn(e.message);show(true)}
  finally{wait('')}
 }
 useEffect(()=>{
  let active=true;
  const check=async()=>{
   try{
    const result=await api('/updates',{op:'daily'});
    if(active)set(result);
   }catch{/* An offline check should never interrupt production. */}
  };
  check();const timer=setInterval(check,3600000);
  return ()=>{active=false;clearInterval(timer)};
 },[]);
 const progress=data?.progress,installing=!!progress||pending==='install';
 useEffect(()=>{
  if(!progress)return;
  let active=true,misses=0,timer;
  const poll=async()=>{
   try{
    const result=await api('/updates',{op:'status'});
    if(!active)return;
    if(result.progress||result.installError){set(result);misses=0}
    else if(result.last||result.current!==data.current){location.reload();return}
    else misses++;
   }catch{misses++}
   if(misses>90){
    warn('Studio is taking longer to restart. Reopen it using the launcher and check out/updates/restart.log.');
    set(old=>({...old,progress:''}));show(true);return;
   }
   if(active)timer=setTimeout(poll,1100);
  };
  timer=setTimeout(poll,800);
  return ()=>{active=false;clearTimeout(timer)};
 },[progress,data?.current]);
 const visible=open||installing;
 useEffect(()=>{
  if(!visible)return;
  const node=dialog.current;
  node.showModal();
  return ()=>{node.close();trigger.current?.focus()};
 },[visible]);
 const release=data?.release;
 const notice=!locked&&!visible&&(data?.last||data?.notify);
 const install=<button className="primary" disabled={!!pending||locked||installing||!!data?.error||data?.offline}
  onClick={()=>act('install',{confirm:true})}><Download/> Update now</button>;
 return <>
  <button ref={trigger} className="brand versionButton" aria-haspopup="dialog" aria-label="Sun Studio updates"
   title="Check for Studio updates" onClick={()=>{show(true);if(!data)act('status')}}>
   <img src="/sun.svg" alt=""/>Sun <em>Studio</em><ChevronDown/>{data?.notify&&<i/>}
  </button>
  {notice&&createPortal(<aside className="updateNote" aria-label="Studio update" role="status">
   {data.last?<><strong>{data.last.failed?'Update interrupted':'Update installed'}</strong><p>{data.last.message}</p>
    <button className="outline" onClick={()=>act('dismiss',{time:data.last.time})}>Dismiss</button></>:
    <><strong>Sun Studio {release.tag} is available</strong>
     <p>Updating restarts Studio. Save your work first.</p>
     <div className="versionActions">{install}<button onClick={()=>show(true)}>What’s new</button><button disabled={!!pending} onClick={()=>act('later')}>Later</button></div></>}
  </aside>,document.body)}
  {visible&&createPortal(<dialog ref={dialog} className="versionDialog" aria-label="Studio updates" onCancel={event=>{event.preventDefault();if(!installing)show(false)}}>
   <div className="versionTitle"><strong>Studio updates</strong><button disabled={installing} aria-label="Close updates" onClick={()=>show(false)}><X/></button></div>
   {data&&<p>Installed v{data.current} · {data.kind} installation</p>}
   {installing?<div className="versionBusy" role="status"><LoaderCircle className="spin"/>{progress||'Checking release…'}<p>Keep Studio open. This page will reload after restart.</p></div>:<>
    {data?.offline?<p>Update checks are disabled by SUN_STUDIO_NO_UPDATES.</p>:<>
     <label><input type="checkbox" disabled={!data||!!pending} checked={!!data?.automatic} onChange={e=>act('automatic',{enabled:e.target.checked})}/> Check GitHub daily for new releases</label>
     <div className="versionActions">
      <button className="outline" disabled={!!pending} onClick={()=>act('check')}><RefreshCw className={pending==='check'?'spin':''}/>{pending==='check'?'Checking…':'Check now'}</button>
      {data?.checked&&<small>Last checked {new Date(data.checked).toLocaleString()}</small>}
     </div>
    </>}
    {(error||data?.error||data?.installError)&&<p className="error" role="alert">{error||data.error||data.installError}</p>}
    {release&&!data.offline?<><h3>What’s new in {release.tag}{data.skipped?' · Skipped':''}</h3>
     <div className="versionNotes">{release.notes||'Open the release on GitHub for details.'}</div>
     <a href={release.url} target="_blank" rel="noopener noreferrer">View GitHub release <ArrowUpRight/></a>
     <p>{locked?'Finish your current work before updating.':'Save any open edits first. Studio will restart and check the new version. Conflicting local files stop the update.'}</p>
     <div className="versionActions">{install}<button disabled={!!pending} onClick={()=>act('later')}>Later</button>
      {!data.skipped&&<button disabled={!!pending} onClick={()=>act('skip')}>Skip this version</button>}</div>
    </>:data?.checked&&!data.error&&!data.offline?<p>You’re up to date.</p>:null}
   </>}
  </dialog>,document.body)}
 </>;
}
