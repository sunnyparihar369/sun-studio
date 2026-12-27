import React,{useEffect,useState} from 'react';

export function Series({api,settings,start,disabled}){
 const [saved,update]=useState(),[source,enter]=useState(''),[guide,direct]=useState('');
 const [cost,price]=useState(''),[confirm,approve]=useState(false),[busy,wait]=useState(false),[error,warn]=useState('');
 useEffect(()=>{api('/series',{op:'status'}).then(update).catch(e=>warn(e.message))},[]);
 const [changeVoice,replace]=useState(false);
 const pending=saved&&saved.done<saved.total;
 const run=async op=>{
  warn('');wait(true);
  try{
   const response=await api('/series',{...settings,op,confirm,guide,source,cost,changeVoice});
   if(op==='clear'){update(null);approve(false)}
   else start(response);
  }catch(e){warn(e.message);update(await api('/series',{op:'status'}).catch(()=>null))}
  finally{wait(false)}
 };
 return <details className="seriesSetup">
 <summary>Produce a series · text or CSV</summary>
 {pending?<><p>Completed {saved.done} of {saved.total}. Next up is {saved.next}</p>
 <p>Resume with the saved production settings. {saved.estimate>0?'Estimated total $'+saved.estimate.toFixed(2):''}</p>
 <label className="permit"><input type="checkbox" checked={changeVoice} onChange={e=>replace(e.target.checked)}/> {settings.voice?'Use the currently selected narrator for remaining episodes':'Continue remaining episodes without narration'}</label>
 <button className="outline" disabled={busy} onClick={()=>{if(window.confirm('Discard remaining jobs? Completed episodes stay in History.'))run('clear')}}>Clear remaining jobs</button></>:<>
 <p>One idea per line, or a CSV with brief and hook columns. All episodes share the voice, style and video settings above.</p>
 <label>Episode ideas<textarea value={source} onChange={e=>enter(e.target.value)} placeholder={'Why do whales sing?\nHow does sonar work?'}/></label>
 <label>Import CSV or text<input type="file" accept=".csv,.txt" onChange={async e=>{
  const f=e.target.files?.[0];if(!f)return;
  if(f.size>200000){warn('Use a file under 200 KB.');return}
  enter(await f.text());
 }}/></label>
 <label>Recurring characters and direction<textarea maxLength={900} value={guide} onChange={e=>direct(e.target.value)} placeholder="Same host, setting, palette and audience for every episode"/></label>
 <label>Your estimated cost per episode in USD · optional<input type="number" min="0" step=".01" value={cost} onChange={e=>price(e.target.value)}/></label>
 </>}
 <label className="permit"><input type="checkbox" checked={confirm} onChange={e=>approve(e.target.checked)}/> Generate and export without pausing for approval. Providers may charge for every episode. No uploads.</label>
 <button className="outline" disabled={busy||disabled||!confirm||(!pending&&!source.trim())} onClick={()=>run(pending?'resume':'start')}>{pending?'Resume series':'Start series'}</button>
 {error&&<p role="alert">{error}</p>}
 </details>
}
