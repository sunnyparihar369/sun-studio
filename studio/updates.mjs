import fs from 'node:fs';
import path from 'node:path';
import semver from 'semver';

export const repo='sunnyparihar369/sun-studio';
const day=86400000;
export function readJSON(file,fallback={}){
 try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return fallback}
}
export function writeJSON(file,data){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file+'.tmp',JSON.stringify(data));
 fs.renameSync(file+'.tmp',file);
}
export async function github(route,request=fetch){
 const response=await request('https://api.github.com/repos/'+repo+route,{
  redirect:'error',headers:{Accept:'application/vnd.github+json','User-Agent':'Sun-Studio-Updater'},
  signal:AbortSignal.timeout(15000)
 });
 if(!response.ok)throw Error('GitHub returned HTTP '+response.status+'. Try checking again later.');
 return response.json();
}
export function newest(rows,current){
 if(!Array.isArray(rows))throw Error('Unexpected release information from GitHub.');
 const beta=!!semver.prerelease(current);
 let best=null;
 for(const item of rows){
  const tag=item?.tag_name;
  if(item?.draft||!item?.published_at||typeof tag!=='string'||!/^v[0-9A-Za-z.-]{1,100}$/.test(tag))continue;
  const version=semver.valid(tag.slice(1));
  if(!version||'v'+version!==tag||(!beta&&(item.prerelease||semver.prerelease(version))))continue;
  if(!semver.gt(version,best?.version||current))continue;
  best={tag,version,notes:String(item.body||'').slice(0,8000),published:item.published_at,
   url:'https://github.com/'+repo+'/releases/tag/'+tag};
 }
 return best;
}

export function updateFeed({current,dir='out/updates',clock=Date.now,request=fetch,offline=process.env.SUN_STUDIO_NO_UPDATES==='1'}){
 const file=path.join(dir,'preferences.json');
 const saved=readJSON(file);
 let prefs={automatic:saved.automatic!==false,skipped:saved.skipped,later:saved.later,until:saved.until};
 if(saved.current===current)Object.assign(prefs,saved);
 let checking;
 const save=()=>writeJSON(file,{...prefs,current});
 function status(){
  const {release,checked,error,automatic}=prefs;
  const hidden=release&&(prefs.skipped===release.tag||(prefs.later===release.tag&&clock()<prefs.until));
  return {current,release,checked,error,automatic:!offline&&automatic,offline,
   skipped:!!release&&prefs.skipped===release.tag,notify:!!release&&!hidden&&!offline&&automatic&&!error};
 }
 async function check(manual=false){
  if(checking)return checking;
  if(offline||(!manual&&(!prefs.automatic||(prefs.attempt&&clock()>=prefs.attempt&&clock()-prefs.attempt<day))))return status();
  checking=(async()=>{
   prefs.attempt=clock();
   try{
    const rows=await github('/releases?per_page=100',request);
    prefs.release=newest(rows,current);
    prefs.checked=clock();
    delete prefs.error;
   }catch(e){prefs.error=e.message.startsWith('GitHub returned')?e.message:'Could not reach GitHub. Check your connection and try again.'}
   save();
   return status();
  })();
  try{return await checking}finally{checking=undefined}
 }
 function preference(op,body){
  if(op==='automatic'&&typeof body.enabled==='boolean')prefs.automatic=body.enabled;
  else if(['skip','later'].includes(op)&&prefs.release&&body.tag===prefs.release.tag){
   if(op==='skip')prefs.skipped=body.tag;
   else{prefs.later=body.tag;prefs.until=clock()+day}
  }else throw Error('Check the current release before changing this preference.');
  save();return status();
 }
 return {status,check,preference};
}
