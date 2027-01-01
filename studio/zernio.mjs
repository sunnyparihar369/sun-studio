import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {check,read,save} from './research.mjs';
import {vault} from './vault.mjs';

// Zernio API v2. Only existing channels are imported. The app never creates
// connections, adds a payment method or changes the user's plan.
const api='https://api.zernio.com/v2';
const validId=value=>typeof value==='string'&&/^[\w-]{1,160}$/.test(value);
const errors={
  401:'Zernio rejected this API key. Replace it in Quick Connect.',
  402:'Zernio requires payment. Sun Studio stopped. Use Direct Connect instead.',
  403:'Check your Zernio key permissions for accounts, usage, billing, media and posts.',
  409:'Zernio reported a conflict or duplicate. Check your Zernio calendar before retrying.',
  429:'Zernio rate limit reached. Wait before retrying.'
};

export function zernioApi(key,request=fetch){
  return async (path,body,idempotencyKey)=>{
    const headers={Authorization:'Bearer '+key,Accept:'application/json'};
    if(body)headers['Content-Type']='application/json';
    if(idempotencyKey)headers['Idempotency-Key']=idempotencyKey;
    const response=await request(api+path,{
      method:body?'POST':'GET',headers,redirect:'error',
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(45000)
    }).catch(()=>null);
    check(response,'Could not reach Zernio. Check your connection and retry.');
    // Never expose provider responses, API keys, signed URLs or raw transport errors.
    if(!response.ok){
      const status=response.status;
      await response.body?.cancel().catch(()=>{});
      const error=Error(errors[status]||'Zernio request failed (HTTP '+status+'). Check the account and post settings.');
      error.rejected=[400,401,402,403,404,413,422].includes(status);
      throw error;
    }
    const data=await response.json().catch(()=>null);
    check(data&&typeof data==='object','Zernio returned an unreadable response. Check the post before retrying.');
    return data;
  };
}

export function freeAllowance(billing,usage,credits){
  check(billing,'Sun Studio could not read billing. Check the key’s Billing access and refresh channels.');
  const {plan,status,balance}=billing;
  check(status?.suspended!==true,'Zernio reports that the workspace is suspended.');
  check(!status?.openInvoiceUrl&&!status?.declineReason,'Zernio reports an open invoice or a payment issue.');
  check(status?.hasAccess!==false,'Zernio reports that this workspace has no access.');
  check(status?.hasAccess===true&&status.suspended===false&&status.openInvoiceUrl===null,
    'Sun Studio could not verify workspace access and invoice status. Refresh channels.');
  check(status.autoUpgradeEnabled!==true,'Automatic upgrades are on in Zernio. Check your billing settings or use Direct Connect.');
  check(status.autoUpgradeEnabled===false,'Sun Studio could not verify that automatic upgrades are off.');
  check(usage,'Sun Studio could not read usage. Check the key’s workspace access and refresh channels.');
  const metered=billing.billingSystem==='metronome'&&plan?.usageBased===true&&usage.usageBased===true;
  check(metered||!(billing.billingSystem==='metronome'||plan?.usageBased||usage.usageBased),
    'Zernio’s plan and usage details disagree. Refresh channels.');
  check(typeof plan?.paid==='boolean','Sun Studio could not verify the Zernio plan.');
  check(!plan.paid||metered,'Zernio reports a paid subscription. Use Direct Connect instead.');
  const accrued=balance?.accruedThisPeriod?.amountMinor;
  check(!Number.isFinite(accrued)||accrued<=0,'Zernio reports charges this billing period. Review billing or use Direct Connect.');
  check((!metered&&balance===null)||accrued===0,'Sun Studio could not verify zero accrued charges.');
  const count=usage.connectedAccounts;
  check(Number.isInteger(count)&&count>=0&&usage.profiles===null&&usage.profile==null,
    'Sun Studio cannot verify the workspace account count. Use an API key with workspace-wide usage access.');
  check(count<=2,'Zernio reports more than two connected accounts. Quick Connect only supports the free allowance.');
  const cap=usage.limits?.uploadsPerPeriod,used=usage.currentPeriod?.uploads;
  check(cap===null||(Number.isInteger(cap)&&Number.isInteger(used)&&used>=0&&used<cap),
    'No free post allowance could be verified. Check your Zernio usage or use Direct Connect.');
  // A usage-based workspace can report paid:true. Require the recurring free
  // credit in that case. A one-time grant or prepaid balance is insufficient.
  if(plan.paid){
    const free=credits?.recurringCreditRemaining;
    check(free?.currency==='USD'&&Number.isSafeInteger(free.amountMinor)&&free.amountMinor>=0,
      'Sun Studio could not verify the monthly free credit. Check Billing access or use Direct Connect.');
    check(free.amountMinor>0,'Zernio reports no monthly free credit remaining. Use Direct Connect or refresh after the next billing cycle.');
  }
  return count;
}

function channel(a){
  check(validId(a.id)&&validId(a.platformUserId),'Zernio returned an invalid channel ID.');
  const username=typeof a.username==='string'?a.username.trim().slice(0,120):'';
  const handle=username?'@'+username.replace(/^@/,''):'';
  const name=a.platform==='instagram'&&handle?handle:String(a.displayName||handle||a.platformUserId).slice(0,120);
  // Share the physical channel ID with direct delivery receipts, but bind
  // approvals to the precise Zernio connection as well as the platform.
  return {provider:'zernio',platform:a.platform,id:a.platformUserId,accountId:a.id,
    key:a.platform+':zernio:'+a.id+':'+a.platformUserId,name,handle};
}

async function connectedZernio(call){
  const list=await call('/accounts?status=connected&includeSandbox=false&includeOverLimit=true&limit=100');
  check(Array.isArray(list.data)&&list.pagination?.hasMore===false,'Cannot verify all Zernio channels. Check your workspace.');
  const enabled=list.data.filter(a=>a.status==='connected'&&a.isEnabled===true);
  const destinations=enabled.filter(a=>['youtube','instagram'].includes(a.platform)&&
    a.isActive===true&&a.needsReconnection===false&&a.platformStatus==='active').map(channel);
  check(new Set(destinations.map(d=>d.key)).size===destinations.length,'Zernio returned duplicate channels.');
  return {enabled,destinations};
}
export async function discoverZernio(call){
  const {enabled,destinations}=await connectedZernio(call);
  // Only the account list is needed for import. Never store provider errors or
  // billing details in a channel snapshot. Every write requires fresh checks.
  const readDetails=async path=>{try{return await call(path)}catch{return null}};
  const [billing,usage]=await Promise.all([readDetails('/billing'),readDetails('/usage')]);
  const credits=billing?.billingSystem==='metronome'&&billing.plan?.paid===true&&billing.plan.usageBased===true
    ?await readDetails('/billing/credits'):null;
  const snapshot={destinations,checkedAt:Date.now(),count:null,publishingIssue:null};
  try{
    snapshot.count=freeAllowance(billing,usage,credits);
    check(enabled.length<=snapshot.count,'Zernio usage and account totals disagree. Refresh in a moment.');
  }catch(error){snapshot.publishingIssue=error.message}
  return snapshot;
}

export function zernioStore({file='out/account/zernio.json',protect=vault,request=fetch}={}){
  let updating=false;
  function status(){
    const saved=read(file);
    if(!saved)return {configured:false,destinations:[]};
    const {count,checkedAt,publishingIssue}=saved;
    const destinations=saved.destinations.map(d=>({...d,readOnly:!!publishingIssue}));
    return {configured:true,count,checkedAt,publishingIssue,destinations};
  }
  async function sync(input){
    check(!updating,'Wait for the Zernio check to finish.');
    updating=true;
    try{
      const prev=read(file);
      const key=input===undefined&&prev?protect(prev.secret,true):input?.trim?.();
      check(typeof key==='string'&&/^[\x21-\x7e]{12,1024}$/.test(key),'Enter a valid Zernio API key.');
      const snapshot=await discoverZernio(zernioApi(key,request));
      check(!input||snapshot.destinations.length,'No active YouTube or Instagram channels found. '+
        (snapshot.publishingIssue||'Connect or renew them in Zernio first. Stop if asked for payment.'));
      save(file,{...snapshot,secret:protect(key)});
    }finally{updating=false}
  }
  function disconnect(){
    check(!updating,'Wait for the Zernio check to finish.');
    fs.rmSync(file,{force:true});
  }
  function connection(dest){
    const saved=read(file);
    check(saved?.destinations.some(d=>d.key===dest.key),'Reconnect Zernio first.');
    const call=zernioApi(protect(saved.secret,true),request);
    return {saved,call};
  }
  function readPost(dest){
    const {call}=connection(dest);
    return path=>{
      check(/^\/posts\/[\w-]+$/.test(path),'Expected an existing Zernio post.');
      return call(path);
    };
  }
  async function authorize(dest){
    const {saved,call}=connection(dest);
    check(!saved.publishingIssue,saved.publishingIssue);
    const verify=async()=>{
      const snapshot=await discoverZernio(call);
      check(!snapshot.publishingIssue,snapshot.publishingIssue);
      check(snapshot.destinations.some(d=>d.key===dest.key&&d.id===dest.id&&d.accountId===dest.accountId),
        'This Zernio channel changed or needs reconnection. Refresh Quick Connect.');
      check(read(file)?.secret===saved.secret,'Zernio settings changed. Review destinations again.');
    };
    await verify();
    return {call,verify};
  }
  async function names(){
    const saved=read(file);
    if(!saved)return [];
    const {destinations}=await connectedZernio(zernioApi(protect(saved.secret,true),request));
    return destinations;
  }
  return {status,sync,disconnect,authorize,readPost,names};
}
export const zernio=zernioStore();

// Zernio returns the upload URL. Only send file bytes to its HTTPS storage,
// never the API authorization header, and never follow a redirect.
function storageUrl(raw){
  let url;
  try{url=new URL(raw)}catch{}
  const roots=['zernio.com','getlate.dev','cloudflarestorage.com','amazonaws.com','storage.googleapis.com'];
  check(url?.protocol==='https:'&&!url.port&&!url.username&&!url.password&&
    roots.some(root=>url.hostname===root||url.hostname.endsWith('.'+root)),
    'Zernio returned an unexpected media host. Upload stopped.');
  return raw;
}

async function upload(call,file,type,guard,request){
  const size=fs.statSync(file).size;
  check(size>0&&size<=5_000_000_000,'Zernio needs a non-empty media file up to 5 GB.');
  guard();
  const ticket=await call('/media/uploads',{filename:type==='video/mp4'?'video.mp4':'cover.jpg',contentType:type,size},randomUUID());
  const url=storageUrl(ticket.uploadUrl);
  check(typeof ticket.id==='string'&&ticket.id.length>0&&ticket.id.length<2048&&!['.','..'].includes(ticket.id),'Missing Zernio upload ID.');
  guard();
  const blob=await fs.openAsBlob(file,{type});
  const response=await request(url,{method:'PUT',body:blob,headers:{'Content-Type':type,'Content-Length':String(size)},
    redirect:'error',signal:AbortSignal.timeout(15*60000)}).catch(()=>null);
  check(response?.ok,'Zernio media upload failed. Check your connection and retry.');
  guard();
  const done=await call('/media/uploads/'+encodeURIComponent(ticket.id)+'/complete',{});
  check(done.id===ticket.id&&done.status==='completed','Zernio has not confirmed the media upload.');
  return storageUrl(done.url);
}

export function zernioPayload({dest,data,caption,scheduledFor,media,thumbnail}){
  const youtube=dest.platform==='youtube';
  const {snippet:s,status:t}=data||{};
  const platformOptions=youtube?{
    title:s.title,visibility:scheduledFor?'public':t.privacyStatus,categoryId:s.categoryId,
    defaultLanguage:s.defaultLanguage,tags:s.tags,notifySubscribers:false,madeForKids:t.selfDeclaredMadeForKids,
    containsSyntheticMedia:t.containsSyntheticMedia,...(thumbnail?{thumbnailUrl:thumbnail}:{})
  }:{shareToFeed:true};
  return {content:youtube?s.description:caption,mediaItems:[{type:'video',url:media}],
    platforms:[{platform:dest.platform,accountId:dest.accountId,platformOptions}],
    ...(scheduledFor?{scheduledFor,timezone:'UTC'}:{publishNow:true})};
}

export function assertSchedule(when){
  check(typeof when==='string'&&Date.parse(when)>Date.now()+60000,
    'Choose a time at least one minute ahead. Sun Studio will not publish a missed schedule immediately.');
  return new Date(when).toISOString();
}

// A 202 means accepted, not delivered. Only a matching destination can
// complete its receipt. Once a post ID exists, retries are read-only.
export function applyZernioStatus(post,dest,record){
  const z=record.zernio;
  check(validId(post?.id)&&post.id===z.postId&&Array.isArray(post.platforms),'Check the post in your Zernio calendar.');
  const leg=post.platforms.find(p=>p.platform===dest.platform&&p.accountId===dest.accountId);
  check(leg,'Cannot confirm the selected Zernio channel.');
  z.status=leg.status;
  if(leg.status==='published'){
    record.complete=true;
    if(validId(leg.platformPostId))record.video=leg.platformPostId;
    delete z.scheduledFor;
  }else if(leg.status==='failed'||leg.status==='cancelled'||post.status==='failed'||post.status==='cancelled'){
    record.complete=false;
    z.status='failed';
  }else if(z.scheduledFor&&post.status==='scheduled'&&leg.status==='pending'){
    const actual=leg.scheduledFor||post.scheduledFor;
    check(Date.parse(actual)===Date.parse(z.scheduledFor),'Check the release time in Zernio before continuing.');
    record.complete=true;
  }else{
    record.complete=false;
  }
  record.publishing=!record.complete;
}

export async function refreshZernio({call,dest,record,commit}){
  const z=record.zernio;
  check(z?.accountId===dest.accountId&&validId(z.postId),'Missing Zernio receipt for this channel.');
  applyZernioStatus(await call('/posts/'+z.postId),dest,record);
  commit();
}

export async function sendZernio({dest,file,cover,data,scheduledFor,record,commit,progress,guard,
  auth,request=fetch,pause=delay,protect=vault}){
  const {call,verify}=auth;
  const z=record.zernio??={accountId:dest.accountId,scheduledFor};
  check(z.accountId===dest.accountId,'Resume using the original Zernio connection.');
  if(!z.postId){
    check(z.scheduledFor===scheduledFor,'Resume with the original schedule.');
    if(scheduledFor)assertSchedule(scheduledFor);
    let body;
    if(z.requestKey){
      check(Date.now()-z.startedAt<23*3600000,
        'The original delivery is unconfirmed. Check Zernio. Sun Studio will not resend after the retry window.');
      body=JSON.parse(Buffer.from(protect(z.pending,true),'base64').toString('utf8'));
    }else{
      progress('Sending MP4 to Zernio');
      const media=await upload(call,file,'video/mp4',guard,request);
      const thumbnail=cover?await upload(call,cover,'image/jpeg',guard,request):undefined;
      body=zernioPayload({dest,data,caption:record.caption,media,thumbnail,scheduledFor});
    }
    await verify();
    guard();
    if(scheduledFor)assertSchedule(scheduledFor);
    if(!z.requestKey){
      // Keep temporary media URLs out of plaintext receipts and browser responses.
      z.pending=protect(Buffer.from(JSON.stringify(body)).toString('base64'));
      z.requestKey=randomUUID();
      z.startedAt=Date.now();
      record.publishing=true;
      commit();
    }
    progress(scheduledFor?'Scheduling in Zernio':'Submitting to Zernio');
    let post;
    try{post=await call('/posts',body,z.requestKey)}
    catch(error){
      if(error.rejected){
        delete record.zernio;
        delete record.publishing;
        commit();
      }
      throw error;
    }
    check(validId(post?.id),'Zernio did not confirm a post ID. Check the Zernio calendar.');
    z.postId=post.id;
    delete z.pending;
    commit();
    applyZernioStatus(post,dest,record);
    commit();
  }
  for(let i=0;!record.complete&&z.status!=='failed'&&i<5;i++){
    progress('Checking Zernio delivery');
    if(i>0)await pause(3000);
    guard();
    await refreshZernio({call,dest,record,commit});
  }
  check(z.status!=='failed','Zernio marked the post failed or cancelled. Review it in Zernio. Sun Studio will not create a duplicate.');
  check(record.complete,'Zernio is still processing this post. Check status in Publisher without uploading again.');
  return record.video;
}
