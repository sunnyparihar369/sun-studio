import {scanRange} from './tracking.mjs';
const day=86400000;
const modes=['relevance','viewCount','date'];
export function memory(previous,time){
 if(!previous||previous.time<=time-14*day)return [];
 const lookup=new Map(previous.videos.map(v=>[v.id,v]));
 const row={
  time:previous.time,top:previous.top,channels:previous.top.map(id=>lookup.get(id)?.channelId).filter(Boolean),
  pitches:previous.ideas.flatMap(idea=>idea.ids.map(id=>({
   id,channel:lookup.get(id)?.channelId,title:lookup.get(id)?.title,topic:idea.topic,subject:idea.subject
  })))
 };
 return [row,...(previous.history||[])].filter(h=>h.time>time-14*day).slice(0,14);
}

// Rotate the search order per query. Preserve the time boundary when following a page token.
export async function discover(query,previous,time,request,range=scanRange(undefined,time)){
 const terms=[...new Set(query.split(',').map(q=>q.trim()).filter(Boolean))].slice(0,3);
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
  const params={q,part:'snippet',type:'video',regionCode:'IN',relevanceLanguage:'hi',order,maxResults:50};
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

export function shortlist(videos,groups,history,limit=15){
 const pitched=history.flatMap(h=>h.pitches);
 const excluded=new Set([...pitched.map(p=>p.id),...history.flatMap(h=>h.top)]);
 const cooling=new Set(history.slice(0,3).flatMap(h=>h.pitches.map(p=>p.channel)));
 const known=new Set(history.flatMap(h=>h.channels));
 const eligible=videos.filter(v=>!excluded.has(v.id)&&!cooling.has(v.channelId));
 const finalists=[],channels=new Set(),titles=new Set();
 // Round-robin across queries within each tier. Input is ordered by observed view velocity.
 for(const revisiting of [false,true]){
  const queues=groups.map(group=>eligible.filter(v=>group.has(v.id)&&known.has(v.channelId)===revisiting));
  let added=true;
  while(added&&finalists.length<limit){
   added=false;
   for(const queue of queues){
    const v=queue.find(v=>!channels.has(v.channelId)&&!titles.has(normalize(v.title)));
    if(!v)continue;
    added=true;channels.add(v.channelId);titles.add(normalize(v.title));finalists.push(v);
    if(finalists.length===limit)break;
   }
  }
 }
 return {finalists,newChannels:finalists.filter(v=>!known.has(v.channelId)).length};
}

const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const generic=new Set('business finance explained personal case study profit india hindi how to make money the of a an in is kya hai ka ki ke aur se कैसे क्या का की के में और है'.split(' '));
export function grounded(drafts,finalists,history){
 const recent=history.flatMap(h=>h.pitches);
 return drafts.flatMap(x=>{
  const source=finalists.find(v=>v.id===x.id);
  const subject=normalize(x.subject),topic=x.subject.trim()+' — '+x.angle.trim();
  if(!source||!subject||!(' '+normalize(source.title)+' ').includes(' '+subject+' '))return [];
  if(!subject.split(' ').some(w=>!generic.has(w)&&/\p{L}/u.test(w)&&w.length>=2))return [];
  if(!x.angle.trim()||!x.hook.trim()||!x.verify.trim()||!x.reason.trim()||topic.length>200||x.hook.length>400)return [];
  if(recent.some(p=>p.id===source.id||normalize(p.subject)===subject||normalize(p.topic)===normalize(topic)))return [];
  return [{topic,subject:x.subject.trim(),hook:x.hook,reason:x.reason,verify:x.verify,ids:[source.id]}];
 });
}

export function approved(candidates,indices,finalists){
 const channels=new Set(),subjects=new Set(),ideas=[];
 for(const index of indices){
  const idea=candidates[index];
  if(!idea||!Number.isInteger(index))continue;
  const source=finalists.find(v=>v.id===idea.ids[0]);
  const subject=normalize(idea.subject);
  if(!source||channels.has(source.channelId)||subjects.has(subject))continue;
  channels.add(source.channelId);subjects.add(subject);ideas.push(idea);
  if(ideas.length===3)break;
 }
 return ideas;
}
