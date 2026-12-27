import fs from 'node:fs';
import {specification} from './spec.mjs';

// Quoted CSV supports commas, double quotes and multi-line briefs. Plain text
// without a header always means one complete idea per line.
export function ideas(source){
 const input=source.trim().replace(/^\ufeff/,'');
 if(!/^(brief|topic)(,hook)?\r?\n/i.test(input))return input.split(/\r?\n/).map(brief=>({brief:brief.trim(),hook:''})).filter(r=>r.brief);
 const rows=[];
 let cols=[],value='',quoted=false;
 for(let i=0;i<=input.length;i++){
  const c=input[i]??'\n';
  if(c==='"'){
   if(quoted&&input[i+1]==='"'){value+='"';i++}
   else quoted=!quoted;
  }else if(!quoted&&(c===','||c==='\n')){
   cols.push(value.trim());value='';
   if(c==='\n'){
    if(cols.length>2)throw Error('Quote CSV fields that contain commas.');
    if(cols.some(Boolean))rows.push({brief:cols[0],hook:cols[1]||''});
    cols=[];
   }
  }else value+=c;
 }
 if(quoted)throw Error('Close the quoted CSV field.');
 return rows.slice(1);
}

export function prepareSeries(b){
 const rows=ideas(b.source);
 if(!rows.length||rows.length>100)throw Error('Enter between 1 and 100 episode ideas.');
 const guide=(b.guide||'').trim();
 if(guide.length>900)throw Error('Limit the series direction to 900 characters.');
 const cost=Number(b.cost||0);
 if(!Number.isFinite(cost)||cost<0||cost>100000)throw Error('Enter a valid price estimate.');
 for(const row of rows){
  if(!row.brief||row.brief.length+guide.length>4400||row.hook.length>350)throw Error('Shorten the episode idea or hook.');
 }
 if(new Set(rows.map(r=>r.brief.toLowerCase())).size!==rows.length)throw Error('Remove duplicate episode ideas.');
 return {rows,guide,settings:{...specification(b),style:b.style,voice:b.voice||''},cost};
}

export function seriesQueue(file,save){
 let series=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
 const persist=()=>save(file,series);
 const status=()=>series&&({total:series.rows.length,done:series.rows.filter(r=>r.completed).length,
  guide:series.guide,settings:series.settings,estimate:series.cost*series.rows.length,
  next:series.rows.find(r=>!r.completed)?.brief});
 function create(b){
  const current=status();
  if(current&&current.done<current.total)throw Error('Resume or clear your unfinished queue.');
  series=prepareSeries(b);
  persist();
 }
 function next(history){
  if(!series)throw Error('No saved series.');
  // A crash can occur just after committing an export. Recover it by run ID.
  for(const row of series.rows)if(row.id&&!row.completed&&history.some(r=>r.id===row.id&&r.movie)){
   row.completed=true;persist();
  }
  const row=series.rows.find(r=>!r.completed);
  if(!row)return null;
  const brief=series.guide?row.brief+'\nSeries direction — '+series.guide:row.brief;
  return {body:{...series.settings,action:'build',source:'scratch',brief,hook:row.hook},
   start(id){row.id=id;row.started=Date.now();persist();return status()},
   finish(id,usage){
    if(row.id!==id)throw Error('Series job changed.');
    row.completed=true;row.elapsedMs=Date.now()-row.started;row.usage=usage;persist();
   }};
 }
 function replaceVoice(id){
  if(!series||!series.rows.some(r=>!r.completed))throw Error('No unfinished series.');
  series.settings.voice=id;persist();
 }
 function clear(){series=null;persist()}
 return {create,next,status,clear,replaceVoice};
}
