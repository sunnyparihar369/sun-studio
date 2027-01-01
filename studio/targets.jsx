import React from 'react';
import {Send,SquarePlay} from 'lucide-react';

export function Destinations({accounts,receipts=[],keys,change,disabled,checkStatus}){
 if(!accounts?.length)return null;
 return <fieldset className="targetList" disabled={disabled}>
 <legend>Publish to</legend>
 {accounts.map(d=>{
  const ig=d.platform==='instagram',r=receipts.find(x=>x.key===d.key);
  const selected=keys.includes(d.key)&&!d.readOnly&&!r?.complete;
  return <div key={d.key} className={'targetRow'+(selected?' selected':'')}>
   <label className="line"><input type="checkbox" checked={selected} disabled={d.readOnly||!!r?.complete||!!r?.canCheck}
    onChange={ev=>change(ev.target.checked?[...keys,d.key]:keys.filter(k=>k!==d.key))}/>
    {ig?<Send/>:<SquarePlay/>}<span><strong>{d.name}</strong><small>{ig?'Instagram · Reel':'YouTube'} · {d.provider==='zernio'?'Zernio':'Direct'} · {d.handle||d.id}{d.readOnly?' · Read-only':''}{d.stale?' · Saved name, refresh failed':''}</small></span>
   </label>
   {r&&<small>{r.failed?'Review in Zernio':r.complete?r.scheduledFor?'Scheduled · '+new Date(r.scheduledFor).toLocaleString():'Delivered':r.canCheck?'Processing':r.uncertain?'Unconfirmed':'Resume'}
    {r.canCheck&&checkStatus&&<button className="receiptCheck" type="button" onClick={()=>checkStatus(d.key)}>Check status</button>}
    {!ig&&r.video&&<> · <a href={'https://youtu.be/'+r.video} target="_blank" rel="noreferrer">View</a></>}</small>}
  </div>
 })}
 {accounts.some(t=>t.readOnly)&&<p className="notice">Zernio publishing is paused. Open Quick Connect for details and refresh channels to recheck.</p>}
 {accounts.some(t=>keys.includes(t.key)&&!t.readOnly&&t.provider==='zernio')&&<p className="notice">Selected Zernio channels send the finished MP4 and any custom thumbnail to Zernio for hosting and publishing. Anyone with a temporary media link can access that file.</p>}
 </fieldset>;
}
export function InstagramConsent({checked,change,disabled,scheduled}){
 return <label className="line reelConsent"><input type="checkbox" checked={checked} disabled={disabled} onChange={e=>change(e.target.checked)}/>
 {scheduled?'Schedule a public Reel for the selected time on each Instagram account.':'Publish a public Reel immediately on each selected Instagram account.'} YouTube visibility and schedules only apply to YouTube.</label>;
}
