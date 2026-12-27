import React from 'react';
import {Send,SquarePlay} from 'lucide-react';

export function Destinations({accounts,receipts=[],keys,change,disabled}){
 if(!accounts?.length)return null;
 return <fieldset className="targetList" disabled={disabled}>
 <legend>Publish to</legend>
 {accounts.map(d=>{
  const ig=d.platform==='instagram',r=receipts.find(x=>x.key===d.key);
  const selected=keys.includes(d.key)&&!r?.complete;
  return <div key={d.key} className={'targetRow'+(selected?' selected':'')}>
   <label className="line"><input type="checkbox" checked={selected} disabled={!!r?.complete}
    onChange={ev=>change(ev.target.checked?[...keys,d.key]:keys.filter(k=>k!==d.key))}/>
    {ig?<Send/>:<SquarePlay/>}<span><strong>{d.name}</strong><small>{ig?'Instagram · Reel now':'YouTube'} · {d.handle||d.id}</small></span>
   </label>
   {r&&<small>{r.complete?'Delivered':r.uncertain?'Check status':'Resume'}{!ig&&r.video&&<> · <a href={'https://youtu.be/'+r.video} target="_blank" rel="noreferrer">View</a></>}</small>}
  </div>
 })}
 </fieldset>;
}
export function InstagramConsent({checked,change,disabled}){
 return <label className="line reelConsent"><input type="checkbox" checked={checked} disabled={disabled} onChange={e=>change(e.target.checked)}/>
 Publish a public Reel immediately on each selected Instagram account. YouTube visibility and schedules only apply to YouTube.</label>;
}
