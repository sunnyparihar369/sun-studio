// Loaded in a detached process before the running server releases its files.
// All replacement code stays in memory until the new server passes /ready.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {prepare,activate} from './update-install.mjs';
import {writeJSON} from './updates.mjs';

const root=process.cwd(),dir=path.join(root,'out','updates');
async function launch(version,port){
 const log=fs.openSync(path.join(dir,'restart.log'),'a');
 const child=spawn(process.execPath,['studio/server.mjs'],{cwd:root,windowsHide:true,detached:true,
  env:{...process.env,SUN_STUDIO_PORT:String(port)},stdio:['ignore',log,log]});
 fs.closeSync(log);
 let failed=false;child.once('error',()=>{failed=true});
 for(let attempt=0;attempt<90&&!failed&&child.exitCode===null&&!child.signalCode;attempt++){
  await delay(400);
  try{
   const res=await fetch('http://127.0.0.1:'+port+'/ready',{redirect:'error',signal:AbortSignal.timeout(1000)});
   const body=await res.json();
   if(body.app==='sun-studio'&&body.ready&&body.version===version&&body.pid===child.pid){
    child.unref();return;
   }
  }catch{}
 }
 if(child.pid&&child.exitCode===null&&!child.signalCode){
  const done=once(child,'exit');child.kill();await done;
 }
 throw Error('The new server failed its startup check. See out/updates/restart.log.');
}

if(!process.send)throw Error('Use the Studio update dialog.');
process.once('message',async({current,version,port})=>{
 let work,committed=false,retain=false;
 const report=data=>{if(process.connected)process.send(data)};
 try{
  work=fs.mkdtempSync(path.join(dir,'install-'));
  const plan=await prepare(root,work,current,version,progress=>report({progress}));
  if(!process.connected)return;
  const gate=new Promise(resolve=>{
   process.once('message',m=>resolve(m.activate===true));
   process.once('disconnect',()=>resolve(false));
  });
  report({prepared:true});
  if(!await gate)return;
  committed=true;
  if(process.connected)await once(process,'disconnect');
  await delay(650);
  const result=await activate(plan,v=>launch(v,port));
  writeJSON(path.join(dir,'last.json'),{...result,version,time:Date.now()});
 }catch(err){
  const message=String(err.message||'Update failed.').slice(0,400);
  if(committed){
   retain=true;
   writeJSON(path.join(dir,'last.json'),{failed:true,message,version,time:Date.now()});
  }else report({error:message});
 }finally{
  if(process.connected)process.disconnect();
  if(work&&!retain&&path.dirname(work)===dir&&path.basename(work).startsWith('install-')){
   try{fs.rmSync(work,{recursive:true,force:true,maxRetries:3})}catch{}
  }
 }
});
process.send({ready:true});
