import {randomUUID} from 'node:crypto';
import {resolve,dirname,basename,relative,isAbsolute} from 'node:path';
import {workerPool} from './worker-pool.mjs';
import {studioSetting} from './environment.mjs';

// The browser workers only need runtime paths and rendering preferences.
const keys=['SystemRoot','PATH','TEMP','TMP','HOME','USERPROFILE','LOCALAPPDATA','PROGRAMFILES',
 'PROGRAMFILES(X86)','APPDATA','DISPLAY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR','LD_LIBRARY_PATH','LANG','FONTCONFIG_PATH'];
const env=Object.fromEntries(keys.map(k=>[k,process.env[k]]).filter(([,v])=>v));
env.SUN_STUDIO_BROWSER=studioSetting('BROWSER')||'';
env.SUN_STUDIO_GPU=studioSetting('GPU')||'auto';
const render=workerPool('scripts/render-worker.mjs',{env,idle:90000});
export const review=workerPool('studio/review-worker.mjs',{env,idle:60000});
export function closeSessions(){render.close();review.close()}

export function renderSession(children,progress){
 const channel=randomUUID(),prefix='[studio-batch '+channel+'] ';
 let active=false;
 return {channel,handle(line,child){
  if(!line.startsWith(prefix))return false;
  const manifest=resolve(line.slice(prefix.length));
  const local=relative(resolve('out'),manifest);
  if(active||isAbsolute(local)||local.startsWith('..')||!basename(dirname(manifest)).startsWith('batch-')||basename(manifest)!=='render.json'){
   child.stdin.end('stop\n');return true;
  }
  active=true;
  render.request(manifest,{children,progress}).then(()=>reply('done'),err=>{
   progress('[render] Worker stopped · '+err.message.slice(0,140));reply('retry');
  });
  function reply(status){
   active=false;
   if(child.exitCode===null&&child.stdin.writable)child.stdin.write(status+'\n');
  }
  return true;
 }};
}
