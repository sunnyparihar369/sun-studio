import {AsyncLocalStorage} from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';

// Concurrent production stages and incoming chat requests must keep separate attribution.
const context=new AsyncLocalStorage();
export const currentUsage=()=>context.getStore()||{};
export const withUsage=(values,fn)=>context.run({...currentUsage(),...values},fn);
const valid=n=>Number.isSafeInteger(n)&&n>=0;
export function readTokens(id,output){
 let input=0,outputCount=0,cached=0,seen=false;
 for(const line of output.split(/\r?\n/)){
  let event;
  try{event=JSON.parse(line)}catch{continue}
  let i,o,c;
  const u=event?.usage;
  if(id==='codex'&&event?.type==='turn.completed'){
   i=u?.input_tokens;o=u?.output_tokens;c=u?.cached_input_tokens??0;
  }else if(id==='claude'&&event?.type==='result'){
   c=u?.cache_read_input_tokens??0;
   i=u?.input_tokens+c+(u?.cache_creation_input_tokens??0);o=u?.output_tokens;
  }else if(id==='opencode'&&event?.type==='step_finish'){
   const t=event.part?.tokens;
   c=t?.cache?.read??0;
   i=t?.input+c+(t?.cache?.write??0);o=t?.output+(t?.reasoning??0);
  }else continue;
  if(!valid(i)||!valid(o)||!valid(c)||c>i)return null;
  seen=true;input+=i;outputCount+=o;cached+=c;
 }
 return seen?{input,output:outputCount,cached}:null;
}
const validJob=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const file=id=>path.resolve(currentUsage().testStorage||'out',id?'desk/'+id:'account','agent-usage.json');
const counts=['calls','failed','metered','input','output','cached','restored'];
function rows(id){
 if(!fs.existsSync(file(id)))return [];
 const values=JSON.parse(fs.readFileSync(file(id),'utf8'));
 if(!Array.isArray(values)||values.some(r=>typeof r?.agent!=='string'||typeof r.model!=='string'||typeof r.provider!=='string'||counts.some(k=>!valid(r[k]))))throw Error('Invalid usage totals.');
 return values;
}
export function usageFor(jobId){
 try{return {all:rows(),project:validJob(jobId)?rows(jobId):undefined}}
 catch{return {error:'Saved usage totals are unavailable.'}}
}
// Synchronous update within the single local server. Store counts only.
function add({id,model},delta){
 if(process.env.NODE_TEST_CONTEXT&&!currentUsage().testStorage)return;
 const {agent,jobId}=currentUsage();
 const name=/^[A-Za-z][A-Za-z -]{0,48}$/.test(agent||'')?agent:'Studio';
 for(const job of validJob(jobId)?[undefined,jobId]:[undefined]){
  try{
   const list=rows(job),target=file(job);
   let row=list.find(r=>r.agent===name&&r.provider===id&&r.model===(model||''));
   if(!row){row={agent:name,provider:id,model:model||''};list.push(row)}
   for(const k of counts)row[k]=(row[k]||0)+(delta[k]||0);
   fs.mkdirSync(path.dirname(target),{recursive:true});
   fs.writeFileSync(target+'.tmp',JSON.stringify(list));
   fs.renameSync(target+'.tmp',target);
  }catch{console.warn('Unable to update local agent usage totals.')}
 }
}
export const recordReplay=provider=>add(provider,{restored:1});
export function recordRequest(provider,output,success){
 const tokens=readTokens(provider.id,output);
 add(provider,{calls:1,failed:success?0:1,metered:tokens?1:0,...tokens});
}
