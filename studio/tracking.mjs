const day=86400000;
export const defaultPeriod={days:14};
export function periodOf(value=defaultPeriod){
 if([1,3,7,14,30,90].includes(value?.days))return {days:value.days};
 const {from,to}=value||{};
 if(value?.days!==0||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<0||from>=to||!Number.isFinite(new Date(to).getTime()))
  throw Error('Choose a valid start and a later end for the custom scan.');
 return {days:0,from,to};
}
export function scanRange(value,time){
 const period=periodOf(value);
 const from=period.days?time-period.days*day:period.from;
 const to=period.days?time:Math.min(time,period.to);
 if(from>=to)throw Error('The scan must start before now.');
 return {from,to,period};
}
export const inRange=(date,range)=>Date.parse(date)>=range.from&&Date.parse(date)<=range.to;
export const scopeKey=s=>JSON.stringify([s.query,periodOf(s.period),(s.channels||[]).map(c=>c.id).sort(),s.mode,s.language,s.style?.slug]);

export function channelLookup(input){
 let text=String(input||'').trim();
 const bad=()=>{throw Error('Use a YouTube @handle, channel URL or UC channel ID.')};
 if(!text||text.length>500)bad();
 if(/^(?:https?:\/\/|(?:www\.|m\.)?youtube\.com\/)/i.test(text)){
  let url;
  try{url=new URL(/^https?:\/\//i.test(text)?text:'https://'+text)}catch{bad()}
  if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname))bad();
  const [prefix,name]=url.pathname.split('/').filter(Boolean).map(x=>decodeURIComponent(x));
  if(prefix==='user'&&name)return {forUsername:name};
  if(prefix==='channel'&&name)text=name;
  else if(prefix?.startsWith('@'))text=prefix;
  else bad();
 }
 if(/^UC[\w-]{22}$/.test(text))return {id:text};
 if(/^@[\p{L}\p{M}\p{N}._·-]{1,60}$/u.test(text))return {forHandle:text};
 bad();
}
export async function resolveChannel(value,request){
 const page=await request('channels',{...channelLookup(value),part:'snippet,contentDetails'});
 const c=page.items?.[0];
 if(!c?.id||!c.contentDetails?.relatedPlaylists?.uploads)throw Error('No public channel found. Check the handle or channel URL.');
 return {id:c.id,name:c.snippet.title,handle:c.snippet.customUrl||''};
}

function duration(s=''){
 const [,d,h,m,n]=s.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)||[];
 return (+d||0)*86400+(+h||0)*3600+(+m||0)*60+(+n||0);
}
export function publicVideo({id,snippet:s,statistics:stats,contentDetails:c,liveStreamingDetails}){
 const seconds=duration(c?.duration),views=Number(stats?.viewCount);
 if(!s?.channelId||s.liveBroadcastContent!=='none'||liveStreamingDetails||!seconds||!Number.isFinite(views)||views<0)return null;
 return {id,seconds,views,date:s.publishedAt,channelId:s.channelId,channel:s.channelTitle,title:s.title};
}
export function rank(items,previous,now,range=scanRange(defaultPeriod,now)){
 const old=new Map((previous?.videos||[]).map(v=>[v.id,v]));
 const hours=(now-previous?.time)/3600000;
 const videos=items.flatMap(item=>{
  const v=publicVideo(item);
  if(!v||!inRange(v.date,range)||!/^[\w-]{11}$/.test(v.id))return [];
  const age=(now-Date.parse(v.date))/3600000;
  if(age<0)return [];
  const p=old.get(v.id);
  const delta=hours>=1&&p&&v.views>=p.views&&hours<24*8?v.views-p.views:null;
  return [{...v,delta,period:delta===null?null:hours,avg:Math.round(v.views/Math.max(1,age)),recent:delta===null?null:Math.round(delta/hours),opening:p?.opening}];
 });
 videos.sort((a,b)=>(b.recent??b.avg)-(a.recent??a.avg));
 return {videos};
}

// Use prior public uploads only. The scan window restricts candidates, never their comparison set.
export function comparison(v,pool,time){
 const seen=new Set([v.id]);
 const sample=pool.filter(p=>{
  if(!p||p.channelId!==v.channelId||seen.has(p.id)||p.seconds<v.seconds/2||p.seconds>v.seconds*2)return false;
  if(!(Date.parse(p.date)<Date.parse(v.date)))return false;
  seen.add(p.id);return true;
 }).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,10);
 if(sample.length<4)return null;
 const sorted=sample.map(s=>s.views).sort((a,b)=>a-b);
 const mid=Math.floor(sorted.length/2);
 const median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 if(!median)return null;
 const ratio=v.views/median,early=time-Date.parse(v.date)<day;
 const label=ratio>=2?'Outlier':early?'Too early':ratio>=1.25?'Above usual':ratio<.75?'Below usual':'Typical';
 return {count:sample.length,median,multiple:Math.floor(ratio*100)/100,label,early};
}
export const strongest=(a,b)=>(b.baseline?.multiple??-1)-(a.baseline?.multiple??-1);

// Walk newest to oldest, skipping pages entirely newer than a historical window.
// Stop once there is additional history for comparisons. Surface any truncation.
export async function uploads(playlistId,range,request,maxPages=10){
 const ids=new Set(),tokens=new Set();
 let pageToken,older=0,limited=false;
 for(let i=0;i<maxPages;i++){
  const page=await request('playlistItems',{part:'contentDetails',playlistId,maxResults:50,...(pageToken?{pageToken}:{})});
  for(const {contentDetails:d} of page.items||[]){
   if(!d?.videoId||ids.has(d.videoId))continue;
   const date=Date.parse(d.videoPublishedAt);
   if(date>range.to)continue;
   ids.add(d.videoId);
   if(date<range.from)older++;
  }
  if(!page.nextPageToken||older>=30)break;
  if(i+1===maxPages||tokens.has(page.nextPageToken)){limited=true;break}
  pageToken=page.nextPageToken;tokens.add(pageToken);
 }
 const pending=[...ids],items=[];
 while(pending.length){
  const page=await request('videos',{part:'snippet,contentDetails,statistics,liveStreamingDetails',id:pending.splice(0,50).join(',')});
  items.push(...(page.items||[]));
 }
 return {items,limited};
}

export async function trackChannels(channels,range,time,request,previous,progress=()=>{}){
 const results=[];
 for(const c of channels){
  progress('Checking uploads · '+c.name);
  try{
   const {items}=await request('channels',{id:c.id,part:'snippet,contentDetails'});
   const channel=items?.[0],playlist=channel?.contentDetails?.relatedPlaylists?.uploads;
   if(!playlist)throw Error('Public uploads unavailable.');
   const data=await uploads(playlist,range,request);
   const pool=data.items.map(publicVideo).filter(Boolean);
   const old=previous?.channels.find(ch=>ch.id===c.id);
   const {videos}=rank(data.items,{time:previous?.time,videos:old?.videos},time,range);
   const list=videos.filter(v=>v.channelId===c.id).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
   for(const v of list)v.baseline=comparison(v,pool,time);
   results.push({...c,name:channel.snippet?.title||c.name,videos:list,limited:data.limited});
  }catch(err){results.push({...c,videos:[],error:err.message})}
 }
 return {time,range,channels:results};
}
