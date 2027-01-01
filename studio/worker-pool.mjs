import {fork} from 'node:child_process';
import {statSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

// Single resident worker per task. Additional concurrent callers get isolated,
// short-lived children. No network listeners or persistence across app exits.
function version(){
 const files=['package-lock.json','package.json','tsconfig.json','remotion.config.ts'];
 for(const dir of ['src','scripts','studio']){
  for(const name of readdirSync(dir,{recursive:dir==='src'})){
   if(/\.(mjs|tsx?|jsx)$/.test(name))files.push(join(dir,name));
  }
 }
 return files.map(file=>{const st=statSync(file,{throwIfNoEntry:false});return file+':'+st?.mtimeMs+':'+st?.size}).join('|');
}

export function workerPool(script,{idle=60000,execArgv=[],env=process.env}={}){
 let spare,timer,stamp;
 function close(){
  clearTimeout(timer);
  if(spare?.connected)spare.disconnect();
  spare=null;
 }
 async function request(input,{children=new Set(),timeout=0,progress=()=>{}}={}){
  const key=version();
  if(key!==stamp){close();stamp=key}
  const child=spare?.connected?spare:fork(script,[],{execArgv,windowsHide:true,env,silent:true});
  spare=null;clearTimeout(timer);children.add(child);
  return new Promise((resolve,reject)=>{
   let stderr='',done=false;
   const limit=timeout?setTimeout(()=>{child.kill();finish(Error('Worker timed out'))},timeout):null;
   const log=data=>{for(const line of String(data).split(/[\r\n]+/))if(line.startsWith('[render]'))progress(line)};
   const errorLog=data=>{stderr=(stderr+data).slice(-600)};
   const exited=()=>finish(Error(stderr.trim()||'Worker exited'));
   const message=reply=>finish(reply.error?Error(reply.error):null,reply.result);
   function finish(error,result){
    if(done)return;
    done=true;clearTimeout(limit);children.delete(child);
    child.stdout.off('data',log);child.stderr.off('data',errorLog);
    child.off('error',finish);child.off('exit',exited);child.off('message',message);
    if(!error&&!spare&&child.connected&&key===stamp&&idle>0){
     spare=child;timer=setTimeout(close,idle);timer.unref();
    }else if(child.connected)child.disconnect();
    if(error)reject(error);else resolve(result);
   }
   child.stdout.on('data',log);child.stderr.on('data',errorLog);
   child.once('exit',exited);child.once('error',finish);child.once('message',message);
   child.send(input,e=>{if(e)finish(e)});
  });
 }
 return {request,close};
}
export function serveWorker(run,release=async()=>{}){
 let active=Promise.resolve();
 process.on('message',input=>{
  active=active.then(async()=>{
   try{const result=await run(input);if(process.connected)process.send({result})}
   catch(e){if(process.connected)process.send({error:String(e.message).slice(0,500)})}
  });
 });
 process.once('disconnect',()=>active.finally(release).finally(()=>process.exit(0)));
}
