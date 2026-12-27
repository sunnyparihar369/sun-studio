import React,{useState,useEffect} from 'react';
import {LoaderCircle,Play} from 'lucide-react';
import {Window} from './agents';

const tools={
 score:['Check this cut','Score the current hook and title, then check timed speech. English scoring patterns can underrate Hinglish.'],
 plan:['Weekly plan','yt-plan uses recent pitches and your production history.','Hours available this week, preferred upload day and work already underway'],
 audit:['Studio audit','yt-audit reviews up to ten local productions, saved thumbnail text and three openings. This covers studio history only.'],
 shorts:['Find Shorts','yt-shorts ranks standalone 20–55 second excerpts using scene boundaries. Start a 9:16 adaptation from a suggestion.'],
 edit:['Edit notes','yt-edit flags pauses, filler and restarts. Leave blank for local audio or word timings. No media is changed.','Optional SRT or VTT subtitles'],
 retention:['Retention','yt-retention needs the audience retention export for this cut. Use two CSV columns, position and percentage still watching.','Position,Audience %'],
 comment:['Draft replies','yt-comment groups comments and suggests replies, hearts and a pin. Nothing is posted.','Paste comments one per line. Remove private details first.']
};
const stages={viral:'Researcher',plan:'Researcher',script:'Writer',shorts:'Vertical scripts',edit:'Editor',package:'Publisher',seo:'Publisher',chapters:'Publisher',audit:'Studio history',retention:'CSV import',comment:'Reply drafts'};
export function Skills({api,job,close,adapt}){
 const id=job.status==='done'?job.id:undefined;
 const [data,set]=useState(),[op,select]=useState(id?'score':'plan'),[input,type]=useState(''),[axis,units]=useState('percent');
 const [result,show]=useState(),[error,warn]=useState(''),[busy,wait]=useState(false);
 useEffect(()=>{api('/skills',{op:'status',id}).then(set).catch(e=>warn(e.message))},[id]);
 const local=['edit','score'].includes(op),needsCut=['score','retention','shorts'].includes(op);
 async function run(){
  wait(true);warn('');show();
  try{show(await api('/skills',{op,id,input,axis}))}catch(e){warn(e.message)}finally{wait(false)}
 }
 const record=data?.production,copy=data?.packaging;
 const used=[...new Set([...(data?.director||[]),...(record?.writing||[]),...(record?.edit?['yt-edit']:[]),...(copy?.skills||[])])];
 return <Window title="YouTube skills" close={close} wide>
 {data&&<details><summary style={{color:'var(--accent)',cursor:'pointer'}}>{data.skills.filter(x=>x.ready).length} / {data.skills.length} installed · View agent assignments</summary>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:6,paddingBlock:14}}>
 {data.skills.map(s=><div key={s.name} style={{background:'#23252a',padding:10,borderRadius:8}}><strong>{s.name}</strong><p style={{margin:0}}>{s.ready?stages[s.name.slice(3)]:'Missing files'}</p></div>)}</div>
 <p>Latest research scan · {data.research?.join(' · ')||'No skill record yet'}</p></details>}
 <section className="notice" style={{marginBlock:14}}>
 <strong>{id?job.title||job.episode?.title:'Choose a production in History for cut-specific tools'}</strong>
 {id&&<p>{used.length?'Recorded for this production · '+used.join(' · '):'No recorded skill runs yet. Check this cut to review it now.'}</p>}
 {record&&<p>{record.source} · {record.selected?.verdict}/100 opening · ~{record.estimatedSeconds}s at 150 wpm<br/>{record.timing}</p>}
 {copy&&<p>{copy.scores.length} titles checked · {copy.chapters||0} draft chapter markers</p>}
 {record?.edit?.cuts.length>0&&<details><summary>Proposed trims</summary>{record.edit.cuts.slice(0,40).map((c,i)=><p key={i}>{c.start}–{c.end}s · {c.why}</p>)}</details>}
 </section>
 <div className="tabs" style={{flexWrap:'wrap'}}>{Object.entries(tools).map(([key,[name]])=><button disabled={busy} key={key} className={op===key?'on':''} onClick={()=>{select(key);type('');warn('');show()}}>{name}</button>)}</div>
 <p>{tools[op][1]}</p>
 <fieldset disabled={busy}>
 {op==='retention'&&<label>Position units<select value={axis} onChange={e=>units(e.target.value)}><option value="percent">Percent of runtime (0–100)</option><option value="seconds">Seconds</option></select></label>}
 {['edit','retention'].includes(op)&&<label>Load a file<input type="file" key={op} accept={op==='edit'?'.srt,.vtt':'.csv'} onChange={async e=>{const f=e.target.files[0];if(!f)return;if(f.size>200000)return warn('Use a file under 200 KB.');type(await f.text());warn('')}}/></label>}
 {tools[op][2]&&<label>{tools[op][2]}<textarea rows={4} value={input} onChange={e=>type(e.target.value)}/></label>}
 <p>{local?'Local check · No API calls':'Runs with your selected CLI · Sends the selected material for analysis'}</p>
 <button className="primary" onClick={run} disabled={needsCut&&!id||!!tools[op][2]&&!input.trim()&&op!=='edit'}>{busy?<LoaderCircle className="spin"/>:<Play/>}{busy?'Analyzing…':tools[op][0]}</button>
 </fieldset>
 {error&&<p className="error">{error}</p>}
 {result&&<><p className="notice" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{result.text}</p>
 {result.clips?.map(c=><article key={c.index}><b>{c.start}–{c.end}s · {c.title}</b><blockquote>{c.hook} · {c.score}/100</blockquote><p>{c.reason} {c.framing} {c.loop}</p><button className="outline" onClick={()=>adapt(c)}>Use as 9:16 brief</button></article>)}</>}
 </Window>
}
