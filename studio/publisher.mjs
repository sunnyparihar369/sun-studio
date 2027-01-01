import fs from 'node:fs';
import {guide,titles,boundaries,line,timeline} from './skills.mjs';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {browser as browserPath} from './browser.mjs';
import {createHash} from 'node:crypto';
import {setupApp} from './connected-apps.mjs';
import {assertSchedule,refreshZernio,sendZernio,zernio} from './zernio.mjs';
import {providerStatus} from './providers.mjs';
import {beginMeta,connectMetaToken,instagramToken,reel,checkCaption} from './instagram.mjs';
import {chooseDestinations,receiptPath,receipts,deliverAll} from './destinations.mjs';
import {account,connect,disconnect,tokenFor,refreshChannels as refreshNames} from './channel.mjs';
import {publishingFormat,customThumbnail} from './publish-format.mjs';
import {mediaInfo,portraitFrame,selectedFrame} from './publish-media.mjs';
import {check,read,save,think,str,object,startScan,startPitches,report,configure,updateChannel,refreshChannels} from './research.mjs';

const dir='out/desk/';
const hash=data=>createHash('sha256').update(data).digest('hex');
const tasks=new Map();
const folder=id=>{
 check(/^[0-9a-f-]{36}$/.test(id)&&fs.existsSync(dir+id+'/result.json'),'Open a completed production.');
 return dir+id+'/';
};
function info(id){
 const root=folder(id),e=read(root+'episode.json'),meta=read(root+'result.json');
 check(e?.id===id&&['16x9','9x16'].includes(meta.format),'Invalid production');
 const file='out/'+id+'-'+meta.format+'.mp4';
 return {root,e,meta,file,ready:meta.movie==='/'+file&&fs.existsSync(file)};
}
const stamp=n=>[Math.floor(n/60),Math.floor(n%60)].map(k=>String(k).padStart(2,'0')).join(':');
export function chapters(e){
 let t=0;const times=[];
 for(const s of e.scenes){
  const from=Math.floor(t/e.fps);
  if(!times.length||from-times.at(-1).from>=10)times.push({from,label:s.chapter});
  t+=Math.max(15,Math.round(s.durationSec*e.fps));
 }
 if(t/e.fps-times.at(-1).from<10)times.pop();
 return times.length>=3?'\n\n'+times.map(s=>stamp(s.from)+' '+s.label).join('\n'):'';
}
export function base(e,media=publishingFormat(e)){
 const terms=[e.title,...media.short?['Shorts']:[]];
 return {title:e.title.slice(0,98),options:[],headline:e.title.split(/\s+/).slice(0,5).join(' ').slice(0,48),
 description:[e.scenes[0].narration,e.disclaimer].filter(Boolean).join('\n\n')+(media.short?'':chapters(e)),
 tags:terms.join(', '),privacy:'private',category:'27',language:'hi',kids:'',synthetic:'',when:'',scene:0};
}
export function queryChecks(title,description,queries){
 const visible=line(title+' '+description.split(/\r?\n/).slice(0,2).join(' ')).toLowerCase();
 return queries.map(q=>({query:q,matched:visible.includes(line(q).toLowerCase())}));
}
export async function reelDraft(e,decide=think){
 const answer=await decide(object({caption:str}),guide('seo')+'Draft a concise Instagram Reel caption in the language of the video. Lead with the hook, use the spoken payoff, and preserve explicit assumptions. No chapters, links, timestamps, unsupported claims or YouTube references. Under 850 characters. At most three relevant hashtags. '+JSON.stringify({title:e.title,story:e.story,shots:timeline(e)}));
 const caption=answer.caption.trim();
 checkCaption(caption);
 return caption;
}
export async function seo(e,decide=think,media=publishingFormat(e)){
 const material=timeline(e),starts=media.short?[]:await boundaries(e);
 const instructions=media.short?
  'Package a YouTube Short. Lead each title with the hook. Aim for fewer than 55 characters. Write one or two concise sentences under 300 characters. No chapter markers or timestamps. Use the language of the video. The cover is a video frame, so each title must stand alone. ':
  'Package a long-form YouTube video. Use searchable titles under 72 characters and a description under 1000 characters with the main query and promise in the first two lines. Write one 3–5 word chapter label per supplied start in order, none if empty. Use the language of the video. ';
 const list=n=>({type:'array',items:str,minItems:n,maxItems:n});
 const r=await decide(object({titles:list(10),description:str,tags:{type:'array',items:str},headline:str,queries:list(3),labels:list(starts.length)}),
 guide('package','seo',media.short?'shorts':'chapters')+instructions+'Draft ten distinct accurate titles, three short plausible search queries, a description, 6–10 specific tags and a complementary cover headline of at most three words under 36 characters. No timestamps in copy, no URLs, unsupported claims or invented keywords. Keep hypothetical numbers explicit. Only promise the answer actually spoken. Preserve hypothetical framing even in thumbnails. Use only this episode '+JSON.stringify({title:e.title,story:e.story,material,starts,disclaimer:e.disclaimer}));
 const candidates=[...new Set(r.titles.map(line))].filter(t=>t&&t.length<=100&&!/[<>]/.test(t));
 const headline=line(r.headline).split(' ').slice(0,3).join(' ').slice(0,48);
 const scores=await titles(candidates,headline);
 const options=scores.slice(0,3).map(s=>s.title);
 check(options.length&&r.description.trim()&&r.headline.trim(),'Invalid copy. Try preparing the package again.');
 const block=starts.map((s,i)=>stamp(s)+' '+line(r.labels[i])).join('\n');
 const description=[r.description,e.disclaimer?.split(' — replace with')[0],block].filter(Boolean).join('\n\n');
 return {options,title:options[0],description,tags:[...new Set(r.tags)].slice(0,10).join(', '),headline,
  analysis:{skills:['yt-package','yt-seo',media.short?'yt-shorts':'yt-chapters'],format:media.youtube,scores,headline,queries:r.queries,chapters:starts.length,
    checks:queryChecks(options[0],description,r.queries)}};
}
async function thumbnail(id,d){
 const project=info(id),{root,e,meta,file,ready}=project,s=e.scenes[d.scene],art=s?.art;
 const media=mediaInfo(project);
 check(s&&typeof d.headline==='string'&&d.headline.trim()&&d.headline.length<=48,'Choose a scene and a short headline.');
 const jpg=root+'cover.jpg';
 d.coverLayout=media.vertical?'portrait':'landscape';
 if(media.vertical&&ready){
  d.coverFrame=selectedFrame(e,d,media);
  const bytes=await portraitFrame(file,media,d.coverFrame);
  fs.writeFileSync(jpg,bytes);
  return hash(bytes);
 }
 delete d.coverFrame;
 const still=path.join('out',id,meta.format,'qa_frames',String(d.scene+1).padStart(2,'0')+'-'+s.id+'.png');
 const motionStill=/^[a-f0-9]{64}$/.test(s.motionCode?.hash)?'public/motion/'+s.motionCode.hash+'-hero.png':null;
 const image=motionStill&&fs.existsSync(motionStill)?'data:image/png;base64,'+fs.readFileSync(motionStill).toString('base64'):art?.image?.startsWith('data:image/svg+xml;base64,')?art.image:fs.existsSync(still)?'data:image/png;base64,'+fs.readFileSync(still).toString('base64'):e.scenes[0].art?.image;

 const browser=await chromium.launch({headless:true,executablePath:browserPath()});
 try{
  const p=await browser.newPage({viewport:media.vertical?{width:1080,height:1920}:{width:1280,height:720}});
  await p.route('**/*',r=>r.request().url().startsWith('data:')?r.continue():r.abort());
  const font=fs.readFileSync('node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2').toString('base64');
  await p.setContent(`<style>@font-face{font-family:Cover;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#111b2b;color:white;overflow:hidden;font-family:Cover,sans-serif}
  img{position:absolute;right:24px;top:44px;width:610px;height:632px;object-fit:contain}
  main{position:absolute;left:59px;top:50%;transform:translateY(-50%);width:590px;letter-spacing:-.06em;font-weight:800;line-height:1.06;overflow-wrap:anywhere}
  span{color:#ffb254;display:block}</style><img hidden><main></main>`);
  if(media.vertical)await p.addStyleTag({content:'img{inset:0;width:100%;height:100%;object-fit:contain}main{top:22%;left:6%;width:88%!important;text-align:center;text-shadow:0 3px 24px #000}'});
  await p.evaluate(async({headline,image})=>{
    const el=document.querySelector('main'),img=document.querySelector('img');
    if(image){img.src=image;await img.decode();img.hidden=false}else el.style.width='1150px';
    const words=headline.trim().split(/\s+/),cut=Math.floor(words.length*.65);
    el.textContent=words.slice(0,cut).join(' ');const accent=document.createElement('span');accent.textContent=words.slice(cut).join(' ');el.append(accent);
    await document.fonts.load('800 100px Cover');
    for(let px=129;px>=44;px-=3){el.style.fontSize=px+'px';if(el.scrollHeight<=590&&el.scrollWidth<=el.clientWidth+1)break}
  },{headline:d.headline,image});
  const bytes=await p.screenshot({type:'jpeg',quality:92});
  fs.writeFileSync(jpg,bytes);
  return hash(bytes);
 }finally{await browser.close()}
}
export function payload(d){
 const tags=[...new Set(d.tags.split(',').map(t=>t.trim()).filter(Boolean))];
 check(d.title.trim()&&d.title.length<=100&&!/[<>]/.test(d.title),'Check the title (1–100 characters).');
 check(Buffer.byteLength(d.description)<=5000&&!/[<>]/.test(d.description),'Check the description (up to 5000 bytes).');
 check(tags.map(t=>t.includes(' ')?'"'+t+'"':t).join(',').length<=500,'Shorten your tags.');
 check(['27','22','25','28','24'].includes(d.category)&&['hi','en','en-IN'].includes(d.language),'Choose category and language.');
 check(['private','unlisted','public','schedule'].includes(d.privacy),'Select visibility.');
 check([d.synthetic,d.kids].every(v=>['yes','no'].includes(v)),'Answer both audience and disclosure questions.');
 const status={privacyStatus:d.privacy==='schedule'?'private':d.privacy,selfDeclaredMadeForKids:d.kids==='yes',containsSyntheticMedia:d.synthetic==='yes',embeddable:true,publicStatsViewable:true,license:'youtube'};
 if(d.privacy==='schedule'){
  check(Date.parse(d.when)>Date.now()+60000,'Select a future schedule time.');
  status.publishAt=new Date(d.when).toISOString();
 }
 return {snippet:{title:d.title,description:d.description,categoryId:d.category,defaultLanguage:d.language,tags},status};
}
export async function requestYT(url,token,method,body,extra={}){
 const binary=Buffer.isBuffer(body);
 const r=await fetch(url,{method,body:binary?body:JSON.stringify(body),headers:{Authorization:'Bearer '+token,'Content-Type':binary?'video/mp4':'application/json',...extra},redirect:'manual',signal:AbortSignal.timeout(120000)});
 if(!r.ok&&r.status!==308){
  const detail=await r.json().catch(()=>({}));
  throw Error('YouTube '+r.status+' · '+(detail.error?.errors?.[0]?.reason||'Request failed')+'. Check channel permissions and quota.');
 }
 return r;
}
const upload='https://www.googleapis.com/upload/youtube/v3/';
export async function transfer({file,commit,record,token,data,progress,request=requestYT}){
 const size=fs.statSync(file).size;
 if(record.video)return;
 let start=0;
 if(!record.location){
  const r=await request(upload+'videos?part=snippet,status&uploadType=resumable&notifySubscribers=false',token,'POST',{snippet:data.snippet,status:{...data.status,privacyStatus:'private',publishAt:undefined}},{'X-Upload-Content-Length':String(size),'X-Upload-Content-Type':'video/mp4'});
  const location=r.headers.get('location');
  check(location&&/^https:\/\/(?:[\w.-]+\.)?(googleapis\.com|youtube\.com)\//.test(location),'Invalid Google upload URL.');
  record.location=location;commit();
 }else{
  const r=await request(record.location,token,'PUT',Buffer.alloc(0),{'Content-Range':'bytes */'+size});
  if(r.status!==308){record.video=(await r.json()).id;check(record.video,'Check YouTube Studio for upload status.');delete record.location;commit();return}
  if(r.headers.has('range'))start=Number(r.headers.get('range').split('-')[1])+1;
 }
 const fd=fs.openSync(file,'r');
 try{
  while(start<size){
   const len=Math.min(8*1024*1024,size-start);
   const chunk=Buffer.alloc(len);
   check(fs.readSync(fd,chunk,0,len,start)===len,'Video file changed.');
   progress('Private upload · '+Math.floor(100*start/size)+'%');
   const r=await request(record.location,token,'PUT',chunk,{'Content-Range':`bytes ${start}-${start+len-1}/${size}`});
   if(r.status!==308){
    record.video=(await r.json()).id;check(record.video,'Check YouTube Studio before retrying.');
    delete record.location;commit();return;
   }
   const next=Number(r.headers.get('range')?.split('-')[1])+1;
   check(next>start&&next<=size,'Upload interrupted. Retry to resume.');
   start=next;
  }
  throw Error('Check upload status using Resume.');
 }finally{fs.closeSync(fd)}
}
const status=id=>{
 const project=info(id),{root,ready,e}=project,media=mediaInfo(project),draft=read(root+'package.json',base(e,media));
 const deliveries=receipts(root,account().destinations);
 const started=deliveries.some(r=>r.platform==='youtube'&&!r.complete);
 return {draft,ready,media,deliveries,started,...tasks.get(id)};
};
async function publish(id,body,progress,guard=()=>{},automatic=false){
 const project=info(id),{root,file,ready,meta,e}=project,d=read(root+'package.json');
 const media=mediaInfo(project);
 check(!meta.critic?.blocked||(!automatic&&body.acknowledgeCritic===true),'Review the Video Critic warnings before publishing.');
 check(ready&&(automatic||body.confirm===true),'Prepare and review the finished MP4 first.');
 const reelWhen=body.reelWhen?assertSchedule(body.reelWhen):undefined;
 if(reelWhen)check(!automatic&&body.confirmReelSchedule===true,'Confirm the public Reel schedule.');
 const targets=chooseDestinations(body.destinations,account().destinations,body.instagramNow,reelWhen);
 const pending=targets.filter(t=>!read(receiptPath(root,t))?.complete);
 check(pending.length,'Already delivered to every selected account.');
 let cover,data;
 if(pending.some(t=>t.platform==='youtube')){
  check(d?.revision&&d.revision===body.revision,'Save and review the YouTube package first.');
  data=payload(d);
  if(customThumbnail(media,d)){
   cover=fs.readFileSync(root+'cover.jpg');
   check(hash(cover)===d.cover,'The thumbnail changed. Prepare it again.');
  }
 }
 if(pending.some(t=>t.platform==='instagram'))checkCaption(body.caption);
 return deliverAll(pending,async dest=>{
  const {id:channelId,platform,key}=dest;
  const note=message=>progress(dest.name+' · '+message);
  note('Checking access');
  const verify=()=>{
   guard();
   check(account().destinations.some(d=>d.key===key),'Account disconnected.');
  };
  const p=receiptPath(root,dest);
  const record=read(p,{channelId,provider:dest.provider||'direct',revision:d?.revision,privacy:platform==='instagram'?'public':d.privacy});
  check(!record.complete&&record.channelId===channelId,'Account changed or upload already complete.');
  check((record.provider||'direct')===(dest.provider||'direct'),'Resume with the original connection for this channel.');
  const commit=()=>save(p,record);
  if(platform==='instagram'){
   const seconds=e.scenes.reduce((n,s)=>n+Math.max(15,Math.round(s.durationSec*e.fps)),0)/e.fps;
   check(seconds>=3&&seconds<=900&&fs.statSync(file).size<=1000000000,'A Reel needs a 3 second to 15 minute MP4 up to 1 GB.');
   record.caption??=body.caption.trim();
   check(record.caption===body.caption.trim(),'Resume with the caption used for this account.');
  }else{
   check(record.revision===d.revision,'Resume with the original YouTube package.');
  }
  if(dest.provider==='zernio'){
   const auth=await zernio.authorize(dest);
   return sendZernio({dest,file,cover:platform==='youtube'&&cover?root+'cover.jpg':undefined,
    data,scheduledFor:platform==='instagram'?reelWhen:data.status.publishAt,
    record,commit,progress:note,guard:verify,auth});
  }
  if(platform==='instagram'){
   const token=await instagramToken(channelId);
   await reel({id:channelId,token,record,commit,file,caption:record.caption,progress:note,guard:verify});
  }else{
   const token=await tokenFor(channelId);
   const request=(...args)=>{verify();return requestYT(...args)};
   await transfer({file,commit,record,token,data,progress:note,request});
   if(!record.cover&&cover){
    note('Setting thumbnail on private upload');
    await request(upload+'thumbnails/set?uploadType=media&videoId='+record.video,token,'POST',cover,{'Content-Type':'image/jpeg'});
    record.cover=true;commit();
   }
   if(d.privacy!=='private'){
    note('Applying approved visibility');
    const r=await request('https://www.googleapis.com/youtube/v3/videos?part=status',token,'PUT',{id:record.video,status:data.status});
    const returned=(await r.json()).status;
    check(returned?.privacyStatus===data.status.privacyStatus&&(!data.status.publishAt||Date.parse(returned.publishAt)===Date.parse(data.status.publishAt)),'YouTube did not confirm visibility. Check Studio.');
   }
   record.complete=true;commit();
  }
  return record.video;
 },guard);
}
export async function publishAutomatic(id,settings,notify,guard,beforeUpload=async()=>true){
 const project=info(id),{root,e,ready}=project,media=mediaInfo(project);
 check(ready&&!status(id).started&&!tasks.get(id)?.working,'A new completed MP4 is required.');
 const progress=note=>{guard();notify(note);tasks.set(id,{working:note})};
 try{
  progress(media.youtube+' · scoring ten titles and preparing metadata');
  const copy=await seo(e,think,media);
  progress('Selecting a title and thumbnail scene');
  const shots=e.scenes.map(({narration,speechText,art})=>({narration,speechText,title:art?.title,focus:art?.focus}));
  const choice=await think(object({titleIndex:{type:'integer',minimum:0,maximum:copy.options.length-1},
    scene:{type:'integer',minimum:0,maximum:shots.length-1},ok:{type:'boolean'},reason:str}),
    guide('package','seo')+'Choose the clearest accurate title index and the best single thumbnail scene index (zero based). Review the spoken content against the caption, on-screen labels, title, description and thumbnail. Reject material contradictions, inaccurate arithmetic, unqualified investment advice or unsourced financial figures presented as fact. Clearly hypothetical worked examples are acceptable. Reject any title or thumbnail promising more than the spoken payoff. Set ok false if unsafe to publish. Explain briefly. '+JSON.stringify({story:e.story,shots,copy}));
  check(choice.ok===true&&copy.options[choice.titleIndex]&&shots[choice.scene],'Editorial check stopped publication. '+choice.reason);
  const {destinations,kids,synthetic,privacy}=settings;
  const hasYT=destinations.some(k=>k.startsWith('youtube:'));
  const hasIG=destinations.some(k=>k.startsWith('instagram:'));
  let caption='';
  if(hasIG){
   progress('Writing the Instagram caption');
   const answer=await think(object({caption:str}),guide('seo')+'Write an Instagram Reel caption in the language of this video. Use the spoken payoff, preserve explicit assumptions, no unsupported claims, links, chapters or YouTube references. Under 850 characters. At most three hashtags. '+JSON.stringify({shots,story:e.story,title:copy.options[choice.titleIndex]}));
   caption=answer.caption.trim();checkCaption(caption);
  }
  const d={...base(e,media),...copy,title:copy.options[choice.titleIndex],scene:choice.scene,kids,synthetic,privacy};
  d.analysis.checks=queryChecks(d.title,d.description,d.analysis.queries);
  if(hasYT){
  payload(d);
  progress((media.vertical?'Extracting portrait cover · ':'Drawing thumbnail · ')+d.title);
  d.cover=await thumbnail(id,d);
  }
  d.revision=hash(JSON.stringify(d));
  save(root+'package.json',d);
  if(!await beforeUpload())return null;
  progress('Checking the selected channel');
  const delivery=await publish(id,{destinations,instagramNow:settings.instagramNow,caption,revision:d.revision},progress,guard,true);
  return {...delivery,title:d.title,privacy:hasYT?privacy:'public'};
 }finally{tasks.delete(id)}
}
async function action(id,op,b){
 const progress=note=>tasks.set(id,{working:note});
 progress(op==='publish'?'Checking channel':op==='save'?'Checking your title':'Scoring titles and preparing metadata');
 try{
  const {root,e}=info(id),current=status(id);
  if(op==='publish'){
   const delivery=await publish(id,b,progress);
   tasks.set(id,{delivery,error:delivery.results.filter(r=>r.error).map(r=>r.name+' · '+r.error).join(' / ')});
   return;
  }
  else{
   check(!current.started,'Upload started. Resume the existing upload.');
   const d=op==='save'?b.draft:{...current.draft,...await seo(e,think,current.media)};
   if(op==='save'){
    const previous=current.draft.analysis;
    const queries=previous?.queries||[];
    const candidates=[...new Set([d.title,...(previous?.scores.map(s=>s.title)||[])].map(line))].filter(Boolean);
    d.analysis={...previous,skills:previous?.skills||['yt-package'],scores:await titles(candidates,d.headline),headline:d.headline,
     checks:queryChecks(d.title,d.description,queries)};
   }
   progress(current.media.vertical?'Creating a 1080 × 1920 cover':'Drawing a 1280 × 720 thumbnail');
   check(Number.isInteger(d.scene)&&d.scene>=0&&d.scene<e.scenes.length,'Select a frame.');
   d.cover=await thumbnail(id,d);
   d.revision=hash(JSON.stringify({...d,revision:undefined}));
   save(root+'package.json',d);
  }
  tasks.set(id,{});
 }catch(e){tasks.set(id,{error:e.message})}
}
export function overview(){
 const r=report();
 return {provider:providerStatus().label,working:r.work,time:r.report?.time,count:(r.report?.ideas.length||0)+(r.manual?.ideas.length||0),auto:r.settings.auto,error:r.error,gemini:r.gemini,
  publishing:[...tasks.values()].find(v=>v.working)?.working};
}
export async function handle(op,b){
 if(op==='research')return report();
 if(op==='track-channel'){await updateChannel(b);return report()}
 if(op==='refresh-channels'){await refreshChannels();return report()}
 if(op==='configure'){configure(b);return report()}
 if(op==='pitch-sources'){startPitches(b);return report()}
 if(op==='scan'){startScan();return report()}
 if(op==='connect')return connect(b.client);
 if(op.startsWith('zernio-')||['setup-app','connect-meta','import-meta','disconnect'].includes(op))check(![...tasks.values()].some(t=>t.working),'Wait for Publisher to finish.');
 if(['zernio-save','zernio-sync','zernio-remove'].includes(op)){
  const current=account();
  check(!current.waiting&&!current.meta.waiting,'Finish the current sign-in first.');
  if(op==='zernio-remove')zernio.disconnect();
  else if(op==='zernio-sync')await zernio.sync();
  else{
   check(typeof b.key==='string','Enter your Zernio API key.');
   await zernio.sync(b.key);
  }
  return account();
 }
 if(op==='setup-app'){
  const a=account();
  check(!a.waiting&&!a.meta.waiting,'Finish the current sign-in first.');
  setupApp(b);return account();
 }
 if(op==='connect-meta')return beginMeta();
 if(op==='import-meta'){await connectMetaToken(b.token);return account()}
 if(op==='disconnect'){disconnect(b.key);return account()}
 if(op==='account'){
  if(b.refreshNames===true)await Promise.race([refreshNames(),new Promise(resolve=>setTimeout(resolve,4000).unref())]);
  return account();
 }
 const id=b.id;folder(id);
 if(op==='reel-caption'){
  check(!tasks.get(id)?.working,'Wait for Publisher to finish.');
  tasks.set(id,{working:'Drafting a Reel caption'});
  try{return {caption:await reelDraft(info(id).e)}}
  finally{tasks.delete(id)}
 }
 if(op==='zernio-check'){
  const dest=account().destinations.find(t=>t.key===b.key&&t.provider==='zernio');
  check(dest,'Reconnect this channel first.');
  const path=receiptPath(folder(id),dest),record=read(path);
  check(record?.zernio?.postId&&record.channelId===dest.id,'No Zernio receipt for this account.');
  tasks.set(id,{working:'Checking Zernio delivery'});
  try{
   const call=zernio.readPost(dest);
   await refreshZernio({call,dest,record,commit:()=>save(path,record)});
  }finally{tasks.delete(id)}
  return status(id);
 }
 if(['package','save','publish'].includes(op)){
  check(!tasks.get(id)?.working,'This agent is already busy.');
  action(id,op,b);
 }
 return status(id);
}
