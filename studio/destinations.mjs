import {check,read} from './research.mjs';

export function chooseDestinations(keys,available,instagramNow){
 check(Array.isArray(keys)&&keys.length>0&&keys.length<=available.length&&new Set(keys).size===keys.length,'Choose connected destinations once each.');
 return keys.map(key=>{
  const dest=available.find(d=>d.key===key);
  check(dest&&['youtube','instagram'].includes(dest.platform)&&/^[\w-]+$/.test(dest.id),'A destination changed. Check connected accounts.');
  if(dest.platform==='instagram')check(instagramNow===true,'Confirm that Instagram Reels will be public immediately.');
  return dest;
 });
}
export function receiptPath(root,dest){
 check(/^[\w-]+$/.test(dest.id)&&['youtube','instagram'].includes(dest.platform),'Invalid destination.');
 const legacy=root+'upload.json';
 return dest.platform==='youtube'&&read(legacy)?.channelId===dest.id?legacy:root+'delivery/'+dest.platform+'-'+dest.id+'.json';
}
export function receipts(root,available){
 return available.flatMap(d=>{
  const r=read(receiptPath(root,d));
  if(!r)return [];
  return [{key:d.key,name:d.name,platform:d.platform,complete:!!r.complete,video:r.video,caption:r.caption,privacy:r.privacy,uncertain:!!r.publishing&&!r.complete}];
 });
}
export async function deliverAll(destinations,send,guard=()=>{}){
 const results=[];
 for(const dest of destinations){
  guard();
  const item={key:dest.key,name:dest.name,platform:dest.platform};
  try{results.push({...item,video:await send(dest),complete:true})}
  catch(err){guard();results.push({...item,error:err.message,complete:false})}
 }
 return {results,complete:results.every(x=>x.complete)};
}
