import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';

// Set only in a distribution whose maintainer operates the collector.
const releaseOrigin='';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function collector(value){
 try{
  const u=new URL(value);
  if(u.username||u.password||u.pathname!=='/'||u.search||u.hash)return '';
  if(u.protocol==='https:'||u.protocol==='http:'&&u.hostname==='127.0.0.1')return u.origin;
 }catch{}
 return '';
}

export function analytics({file='out/account/analytics.json',env=process.env,send=fetch,now=Date.now}={}){
 const origin=collector(env.SUN_STUDIO_ANALYTICS_ORIGIN??releaseOrigin);
 const disabled=env.DO_NOT_TRACK==='1';
 const day=()=>new Date(now()).toISOString().slice(0,10);
 let running,failedAt;
 function read(){
  try{
   const s=JSON.parse(fs.readFileSync(file,'utf8'));
   if(s.version===1&&s.origin===origin&&origin&&uuid.test(s.id)&&Array.isArray(s.projects)&&
      s.projects.every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)))return s;
  }catch{}
 }
 function write(s){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file+'.tmp',JSON.stringify(s),{mode:0o600});
  fs.renameSync(file+'.tmp',file);
 }
 function status(){
  const s=read();
  return {origin,disabled,enabled:!!s&&!disabled,saved:fs.existsSync(file),
   videos:s?.projects.length??0,lastSent:s?.sentDay||null,pending:!!s&&s.sentCount!==s.projects.length};
 }
 function consent(enabled,destination){
  if(enabled===false){
   running?.abort();running=undefined;failedAt=undefined;
   fs.rmSync(file,{force:true});
  }else{
   if(enabled!==true||!origin||disabled||destination!==origin)throw Error('Check the analytics destination and privacy settings.');
   if(!read())write({version:1,origin,id:randomUUID(),projects:[]});
   void activity();
  }
  return status();
 }
 // A cumulative count makes retries idempotent. No project identifier leaves
 // this process. Re-read consent after the request in case it was revoked.
 async function activity(){
  if(!origin||disabled||running||(failedAt!==undefined&&now()-failedAt<60000))return;
  const s=read(),today=day();
  if(!s||s.sentDay===today&&s.sentCount===s.projects.length)return;
  const controller=new AbortController();
  running=controller;
  try{
   const response=await send(origin+'/v1/activity',{
    method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',credentials:'omit',
    signal:AbortSignal.any([controller.signal,AbortSignal.timeout(4000)]),
    body:JSON.stringify({id:s.id,videos:s.projects.length})
   });
   if(response.status!==204)throw Error('Collector unavailable');
   const latest=read();
   if(latest?.id!==s.id||controller.signal.aborted)return;
   write({...latest,sentDay:today,sentCount:s.projects.length});
   failedAt=undefined;
  }catch{if(!controller.signal.aborted)failedAt=now()}
  finally{
   if(running===controller){
    running=undefined;
    if(failedAt===undefined&&read()?.projects.length>s.projects.length)void activity();
   }
  }
 }
 function exported(projectId){
  if(!origin||disabled||!uuid.test(projectId))return;
  try{
   const s=read();if(!s)return;
   const key=createHash('sha256').update(projectId).digest('hex');
   if(!s.projects.includes(key)){s.projects.push(key);write(s)}
   void activity();
  }catch{/* Analytics must never interrupt an export. */}
 }
 return {status,consent,activity,exported};
}
