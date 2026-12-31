import {scanRange} from './tracking.mjs';
const day=86400000;
const modes=['relevance','viewCount','date'];
export function memory(previous,time){
 if(!previous||previous.time<=time-14*day)return [];
 const lookup=new Map(previous.videos.map(v=>[v.id,v]));
 const row={
  time:previous.time,top:previous.top,channels:previous.top.map(id=>lookup.get(id)?.channelId).filter(Boolean),
  pitches:previous.ideas.flatMap(idea=>idea.ids.map(id=>({
   id,channel:lookup.get(id)?.channelId,title:lookup.get(id)?.title,topic:idea.topic,subject:idea.subject,hook:idea.hook
  })))
 };
 return [row,...(previous.history||[])].filter(h=>h.time>time-14*day).slice(0,14);
}

// Rotate the search order per query. Preserve the time boundary when following a page token.
export async function discover(query,previous,time,request,range=scanRange(undefined,time)){
 const terms=[...new Set(query.split(',').map(q=>q.trim()).filter(Boolean))].slice(0,5);
 const compatible=JSON.stringify(previous?.range?.period||{days:14})===JSON.stringify(range.period);
 const prior=compatible&&previous?.query===query&&previous.time>time-14*day?previous.discovery:null;
 const turn=prior?prior.turn+1:0;
 const pages=(prior?.pages||[]).filter(p=>p.time>time-day);
 const ids=new Set(),groups=[],orders=[];
 for(const [i,q] of terms.entries()){
  const order=modes[(turn+i)%modes.length];
  orders.push(order);
  const index=pages.findIndex(p=>p.q===q&&p.order===order);
  const old=index<0?null:pages.splice(index,1)[0];
  const params={q,part:'snippet',type:'video',order,maxResults:50};
  const bounds=t=>{
   const {from,to}=scanRange(range.period,t);
   return {publishedAfter:new Date(from).toISOString(),publishedBefore:new Date(to).toISOString()};
  };
  const first=()=>request('search',{...params,...bounds(time)});
  let cursor=old?.token?old:null,data;
  if(cursor){
   try{
    data=await request('search',{...params,pageToken:cursor.token,...bounds(cursor.time)});
   }catch(e){if(!/invalidPageToken/i.test(e.message))throw e;cursor=null}
  }
  if(!cursor)data=await first();
  if(data.nextPageToken)pages.push({q,order,time:cursor?.time??time,token:data.nextPageToken});
  const group=new Set((data.items||[]).map(x=>x.id?.videoId).filter(Boolean));
  groups.push(group);
  for(const id of group)ids.add(id);
 }
 const items=[],pending=[...ids];
 while(pending.length){
  const data=await request('videos',{part:'snippet,statistics,contentDetails,liveStreamingDetails',id:pending.splice(0,50).join(',')});
  items.push(...(data.items||[]));
 }
 return {items,groups,discovery:{turn,pages,orders}};
}

export function shortlist(videos,groups,history,limit=15,perChannel=1){
 const pitched=new Set(history.flatMap(h=>h.pitches.map(p=>p.id)));
 const excluded=new Set([...pitched,...history.flatMap(h=>h.top)]);
 const cooling=new Set(history.slice(0,3).flatMap(h=>h.pitches.map(p=>p.channel)));
 const known=new Set(history.flatMap(h=>h.channels));
 // A zero-pitch run should not exhaust an entire watchlist. Rotate search
 // results, but keep unpitched uploads from explicitly followed channels.
 const eligible=videos.filter(v=>v.tracked?!pitched.has(v.id):!excluded.has(v.id)&&(perChannel>1||!cooling.has(v.channelId)));
 const finalists=[],channels=new Map(),titles=new Set();
 const maxPerChannel=3;
 // Round-robin across queries within each tier. Input is ordered by observed view velocity.
 for(const revisiting of [false,true]){
  const queues=groups.map(group=>eligible.filter(v=>group.has(v.id)&&known.has(v.channelId)===revisiting));
  let added=true;
  while(added&&finalists.length<limit){
   added=false;
   for(const queue of queues){
    const v=queue.find(v=>(channels.get(v.channelId)||0)<(v.tracked?maxPerChannel:perChannel)&&!titles.has(normalize(v.title)));
    if(!v)continue;
    added=true;channels.set(v.channelId,(channels.get(v.channelId)||0)+1);titles.add(normalize(v.title));finalists.push(v);
    if(finalists.length===limit)break;
   }
  }
 }
 return {finalists,newChannels:new Set(finalists.filter(v=>!known.has(v.channelId)).map(v=>v.channelId)).size};
}

const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const generic=new Set('business finance explained personal case study profit india hindi how to make money the of a an in is kya hai ka ki ke aur se कैसे क्या का की के में और है'.split(' '));
const clean=value=>typeof value==='string'?value.trim():'';
export function grounded(drafts,finalists,history,{mode='source',reject=()=>{}}={}){
 const recent=history.flatMap(h=>h.pitches);
 return drafts.flatMap(x=>{
  const source=finalists.find(v=>v.id===x?.id);
  const drop=reason=>{reject(source?.id,reason);return []};
  if(!source)return drop('No matching video in the selected sources.');
  const subject=normalize(x.subject),topic=clean(x.subject)+' — '+clean(x.angle);
  if(!subject||!clean(x.angle)||!clean(x.hook)||!clean(x.verify)||!clean(x.reason))
   return drop('The draft was missing a subject, angle, hook, rationale or verification step.');
  if(topic.length>200||x.hook.length>350)return drop('The topic or hook was too long for a production brief.');
  if([x.visual,x.pattern,x.reason,x.verify].some(v=>clean(v).length>900))return drop('A supporting note exceeded 900 characters.');
  if(mode==='source'){
   if(!(' '+normalize(source.title)+' ').includes(' '+subject+' '))return drop('The subject does not appear in the source title.');
   if(!subject.split(' ').some(w=>!generic.has(w)&&/\p{L}/u.test(w)&&w.length>=2))return drop('The subject was too generic.');
  }else{
   if(!clean(x.pattern)||!clean(x.visual))return drop('The draft lacked a source pattern or a new opening shot.');
   if([x.hook,x.angle,topic].some(v=>normalize(v)===normalize(source.title)))return drop('The draft reused the source title.');
  }
  if(recent.some(p=>(mode==='source'&&p.id===source.id)||normalize(p.subject)===subject||normalize(p.topic)===normalize(topic)||normalize(p.hook)===normalize(x.hook)))
   return drop('A recent pitch already covers this subject or hook.');
  return [{topic,subject:clean(x.subject),hook:clean(x.hook),reason:clean(x.reason),verify:clean(x.verify),ids:[source.id],
   mode,pattern:clean(x.pattern),visual:clean(x.visual)}];
 });
}

export function approved(candidates,indices,finalists,reject=()=>{}){
 const sources=new Set(),subjects=new Set(),hooks=new Set(),ideas=[];
 for(const index of new Set(indices)){
  const idea=candidates[index];
  if(!idea||!Number.isInteger(index))continue;
  const source=finalists.find(v=>v.id===idea.ids[0]);
  if(!source)continue;
  const subject=normalize(idea.subject),hook=normalize(idea.hook);
  if(sources.has(source.id)||subjects.has(subject)||hooks.has(hook)){
   reject(source.id,'Another accepted pitch used this video, subject or hook.');continue
  }
  if(ideas.length===3){reject(source.id,'Three higher-ranked pitches filled this round.');continue}
  sources.add(source.id);subjects.add(subject);hooks.add(hook);ideas.push(idea);
 }
 return ideas;
}
