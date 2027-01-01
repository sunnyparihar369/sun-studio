import fs from 'node:fs';
import path from 'node:path';
import {fork} from 'node:child_process';
import {readJSON,updateFeed} from './updates.mjs';

export function updateService({port,idle,shutdown,dir='out/updates',current=readJSON('package.json').version,request,start=fork}){
 const feed=updateFeed({current,dir,request});
 const receipt=path.join(dir,'last.json');
 let progress='',error='';
 function status(){
  return {...feed.status(),progress,installError:error,last:readJSON(receipt,null),kind:fs.existsSync('.git')?'Git':'ZIP'};
 }
 async function handle(body){
  const {op}=body;
  if(op==='status')return status();
  if(progress)throw Error('An update is already running.');
  if(op==='dismiss'){
   if(readJSON(receipt)?.time===body.time)fs.rmSync(receipt,{force:true});
   error='';return status();
  }
  if(op==='check'||op==='daily'){
   await feed.check(op==='check');return status();
  }
  if(op!=='install'){feed.preference(op,body);return status()}
  if(!body.tag||body.confirm!==true||feed.status().offline||body.tag!==feed.status().release?.tag)
   throw Error('Review the current release before installing.');
  if(!idle())throw Error('Finish production, editing, sign-in, research and publishing first.');
  progress='Checking the release again';error='';
  try{
   const fresh=await feed.check(true);
   if(fresh.error||fresh.release?.tag!==body.tag)throw Error('The release changed or is unavailable. Check again before installing.');
   if(!idle())throw Error('Studio is busy. Try again when the current job ends.');
   fs.rmSync(receipt,{force:true});
   const child=start(path.resolve('studio/update-worker.mjs'),[],{detached:true,windowsHide:true,
    stdio:['ignore','ignore','ignore','ipc'],execArgv:[]});
   let restarting=false;
   const startup=setTimeout(()=>{child.kill()},30000);
   const fail=message=>{if(!restarting){error=message;progress=''}};
   child.once('error',()=>fail('Could not start the installer.'));
   child.once('exit',()=>{clearTimeout(startup);if(!error)fail('Installer stopped before restart. Your files are unchanged.')});
   child.on('message',m=>{
    if(m.ready){
     clearTimeout(startup);
     child.send({current,version:fresh.release.version,port});
     return;
    }
    if(m.error)return fail(m.error);
    if(m.progress)progress=m.progress;
    if(m.prepared){
     if(!idle()){
      child.send({activate:false});return fail('Studio became busy. Try updating when the job ends.');
     }
     progress='Restarting Sun Studio';restarting=true;
     child.send({activate:true},err=>{
      if(err){restarting=false;return fail('Could not hand off the update.')}
      shutdown();
     });
    }
   });
   return status();
  }catch(err){progress='';throw err}
 }
 return {current,handle,locked:()=>!!progress};
}
