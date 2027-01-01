import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {check,env,read,save} from './research.mjs';
import {metaApp} from './connected-apps.mjs';
import {vault} from './vault.mjs';

const store='out/account/instagram.json';
const accounts=()=>read(store,[]);
const version='v25.0',api='https://graph.facebook.com/'+version+'/';
export const callback='/oauth/instagram/callback';
const redirect='http://localhost:3917'+callback;
let pending,notice='';
export function instagramAccounts(){
 return accounts().map(({id,username,page})=>({id,name:'@'+username,handle:page,platform:'instagram',key:'instagram:'+id}));
}
export function removeInstagram(id){save(store,accounts().filter(a=>a.id!==id));notice=''}
export function metaStatus(){
 const cfg=metaApp(env());
 if(pending&&pending.until<Date.now()){pending=null;notice='Meta sign-in expired.'}
 return {configured:!!(cfg.META_APP_ID&&cfg.META_APP_SECRET),waiting:!!pending,notice,redirect};
}
export function beginMeta(){
 const {META_APP_ID:client_id,META_LOGIN_CONFIG_ID:config_id}=metaApp(env());
 check(metaStatus().configured&&!pending,'Check Meta app settings or finish the pending login.');
 const state=randomUUID();
 pending={state,until:Date.now()+300000};notice='';
 const params=new URLSearchParams({client_id,redirect_uri:redirect,state,response_type:'code',...(config_id?{config_id}:{scope:'pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish'})});
 return {url:'https://www.facebook.com/'+version+'/dialog/oauth?'+params};
}
async function request(url,opts){
 const response=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(300000)});
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data||data.error)throw Object.assign(Error('Meta request failed ('+(data?.error?.code||response.status)+'). Check access, media requirements and publishing permissions.'),{rejected:!!data?.error&&response.status>=400&&response.status<500});
 return data;
}
export async function graph(token,path,params={},post=false){
 const body=new URLSearchParams(params);
 return request(api+path+(post?'':'?'+body),{method:post?'POST':'GET',headers:{Authorization:'Bearer '+token},...(post?{body}:{})});
}
export async function findPages(token,call=graph){
 const found=new Map(),seen=new Set();
 let after;
 do{
  const res=await call(token,'me/accounts',{fields:'id,name,access_token,instagram_business_account{id,username}',limit:100,...(after?{after}:{})});
  for(const page of res.data||[]){
   const ig=page.instagram_business_account;
   if(!ig?.username||!page.access_token||!/^\d+$/.test(ig.id)||!/^\d+$/.test(page.id))continue;
   found.set(ig.id,{id:ig.id,username:ig.username,page:page.name,pageId:page.id,token:page.access_token});
  }
  after=res.paging?.next&&res.paging?.cursors?.after;
  if(seen.has(after))break;
  seen.add(after);
 }while(after);
 check(found.size,'No Instagram professional accounts found. Check the Facebook Page link and Page permissions.');
 return [...found.values()];
}
export async function connectMetaToken(input){
 check(typeof input==='string'&&/^\S{15,4096}$/.test(input.trim()),'Enter a Meta user access token.');
 const added=await findPages(input.trim());
 const merged=new Map(accounts().map(a=>[a.id,a]));
 for(const a of added)merged.set(a.id,{...a,token:vault(a.token)});
 save(store,[...merged.values()]);
 notice='Connected '+added.map(a=>'@'+a.username).join(', ');
}
export async function finishMeta(q){
 check(metaStatus().waiting&&q.get('state')===pending.state&&!pending.used,'Invalid or expired Meta sign-in.');
 pending.used=true;
 try{
  check(q.get('code'),'Sign-in cancelled.');
  const {META_APP_ID:client_id,META_APP_SECRET:client_secret}=metaApp(env(),true);
  const result=await request(api+'oauth/access_token',{method:'POST',body:new URLSearchParams({client_id,client_secret,redirect_uri:redirect,code:q.get('code')})});
  await connectMetaToken(result.access_token);
 }catch{notice='Instagram sign-in failed. Check Meta permissions and linked Pages, or import a Meta user token.'}
 finally{pending=null}
 return notice;
}
export async function instagramName(id){
 const a=accounts().find(item=>item.id===id);
 check(a,'Reconnect the selected Instagram account.');
 const page=await graph(vault(a.token,true),a.pageId,{fields:'name,instagram_business_account{id,username}'});
 const ig=page.instagram_business_account;
 check(ig?.id===id&&ig.username,'Check your Instagram connection.');
 return {name:'@'+ig.username,handle:page.name||a.page};
}
export async function instagramToken(id){
 const a=accounts().find(item=>item.id===id);
 check(a,'Reconnect the selected Instagram account.');
 const token=vault(a.token,true);
 const page=await graph(token,a.pageId,{fields:'instagram_business_account{id,username}'});
 check(page.instagram_business_account?.id===id&&page.instagram_business_account.username===a.username,'Instagram account changed. Reconnect before publishing.');
 return token;
}
async function upload(token,container,file){
 const size=fs.statSync(file).size;
 const url='https://rupload.facebook.com/ig-api-upload/'+version+'/'+container;
 const result=await request(url,{method:'POST',headers:{Authorization:'OAuth '+token,offset:'0',file_size:String(size),'Content-Length':String(size),'Content-Type':'application/octet-stream'},body:fs.createReadStream(file),duplex:'half'});
 check(result.success,'Instagram could not accept this MP4.');
}
export function checkCaption(caption){
 check(typeof caption==='string'&&caption.trim()&&Array.from(caption).length<=2200,'Enter a Reel caption of 1 to 2,200 characters.');
}
// A container has its own publication state. An ambiguous publish is reconciled by ID,
// never by issuing another create or publish request on a retry.
export async function reel({id,token,caption,file,record,commit,progress,guard=()=>{},call=graph,send=upload,wait=sleep}){
 checkCaption(caption);
 if(record.complete)return;
 if(!record.container){
  guard();progress('Creating Instagram Reel');
  const {id:container}=await call(token,id+'/media',{media_type:'REELS',upload_type:'resumable',caption,share_to_feed:'true'},true);
  check(/^\d+$/.test(container),'Instagram did not return a container.');
  record.container=container;commit();
 }
 if(!record.sent){
  guard();progress('Sending local MP4 to Instagram');
  await send(token,record.container,file);
  record.sent=true;commit();
 }
 for(let attempt=0;attempt<6;attempt++){
  guard();progress('Checking Instagram processing');
  const {status_code:status}=await call(token,record.container,{fields:'status_code'});
  if(status==='PUBLISHED'){record.complete=true;commit();return}
  if(record.publishing)throw Error('Instagram publication is unconfirmed. Check the account and retry the status check.');
  if(status==='FINISHED'){
   guard();progress('Publishing Reel to Instagram');
   record.publishing=true;commit();
   let result;
   try{result=await call(token,id+'/media_publish',{creation_id:record.container},true)}
   catch(err){if(err.rejected){delete record.publishing;commit()}throw err}
   check(result.id,'Instagram publication is unconfirmed. Check the account.');
   record.video=result.id;record.complete=true;commit();return;
  }
  if(['ERROR','EXPIRED'].includes(status)){
   delete record.container;delete record.sent;commit();
   throw Error('Instagram processing failed or expired. Check the MP4 before retrying.');
  }
  if(attempt<5)await wait(60000);
 }
 throw Error('Instagram is processing the Reel. Retry to check this same upload.');
}
