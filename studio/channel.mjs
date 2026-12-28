import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {apps} from './connected-apps.mjs';
import {vault} from './vault.mjs';
import {zernio} from './zernio.mjs';
import {instagramAccounts,removeInstagram,metaStatus} from './instagram.mjs';
import {OAuth2Client} from 'google-auth-library';
import {check,read,save} from './research.mjs';

const redirect='http://127.0.0.1:8765/oauth/youtube/callback';
const session='out/account/youtube.json';
let pending=null,notice='';
function clients(){
 const files=['youtube-client.json'];
 try{
  for(const f of fs.readdirSync('..').filter(x=>/^client_secret_.*\.apps\.googleusercontent\.com\.json$/.test(x)))files.push(path.join('..',f));
 }catch{}
 const stored=apps().google.map(c=>({...c,label:'Sunny Studio · '+c.id.split('.')[0].slice(-10)}));
 const existing=files.flatMap(file=>{
  try{
   const c=read(file),o=c?.installed||c?.web;
   if(!o?.client_id||!o.client_secret||(!c.installed&&!o.redirect_uris?.includes(redirect)))return [];
   return [{id:o.client_id,label:(file.startsWith('..')?o.project_id:'Studio')+' · '+path.basename(file).slice(0,31),key:o.client_secret}];
  }catch{return []}
 });
 return [...stored,...existing.filter(c=>!stored.some(s=>s.id===c.id))];
}
function client(id){
 const c=clients().find(x=>x.id===id);
 check(c,'Choose an OAuth client for this studio.');
 return new OAuth2Client(c.id,c.encrypted?vault(c.encrypted,true):c.key,redirect);
}
export function youtubeRecords(saved=read(session)){
 return saved?.accounts||(saved?.channel?[saved]:[]);
}
export function account(){
 const channels=youtubeRecords().map(({channel})=>({...channel,platform:'youtube',key:'youtube:'+channel.id}));
 const {destinations,...quick}=zernio.status();
 return {channel:channels[0],destinations:[...channels,...instagramAccounts(),...destinations],zernio:quick,clients:clients().map(({id,label})=>({id,label})),waiting:!!pending,notice,meta:metaStatus()};
}
export function disconnect(key){
 const target=account().destinations.find(c=>c.key===key);
 check(target,'Select a connected account.');
 check(target.provider!=='zernio','Remove the Zernio connection from Quick Connect.');
 if(target.platform==='instagram')return removeInstagram(target.id);
 save(session,{accounts:youtubeRecords().filter(c=>c.channel.id!==target.id)});
 notice='';
}
async function mine(token){
 const response=await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)});
 const body=await response.json();
 check(response.ok&&body.items?.length===1,'Select one channel and enable YouTube Data API v3.');
 const c=body.items[0];return {id:c.id,name:c.snippet.title,handle:c.snippet.customUrl||''};
}
export async function tokenFor(channelId){
 const saved=youtubeRecords().find(c=>c.channel.id===channelId);check(channelId&&saved,'Reconnect and confirm your YouTube channel.');
 const auth=client(saved.client);
 let token;
 try{auth.setCredentials({refresh_token:vault(saved.token,true)});token=(await auth.getAccessToken()).token}
 catch{throw Error('Google sign-in expired. Reconnect your channel.')}
 check((await mine(token)).id===channelId,'Channel changed. Reconnect.');
 return token;
}
export async function connect(id){
 check(!pending,'Finish sign-in in the open browser tab.');
 const auth=client(id),state=randomUUID();
 const {codeVerifier,codeChallenge}=await auth.generateCodeVerifierAsync();
 const url=auth.generateAuthUrl({state,access_type:'offline',prompt:'select_account consent',scope:['https://www.googleapis.com/auth/youtube.force-ssl'],code_challenge:codeChallenge,code_challenge_method:'S256'});
 notice='';
 const server=http.createServer(async(req,res)=>{
  const uri=new URL(req.url,redirect),q=uri.searchParams;
  res.setHeader('Content-Type','text/plain; charset=utf-8');res.setHeader('Cache-Control','no-store');
  if(req.headers.host!=='127.0.0.1:8765'||uri.pathname!=='/oauth/youtube/callback'||q.get('state')!==state||pending!==server){res.writeHead(403);return res.end('Invalid callback.')}
  server.close();
  try{
   check(q.get('code'),'Sign-in cancelled.');
   const {tokens}=await auth.getToken({code:q.get('code'),codeVerifier});
   check(tokens.refresh_token,'Missing offline access. Reconnect the account.');
   const channel=await mine(tokens.access_token);
   check(pending===server,'Sign-in expired');
   const accounts=youtubeRecords().filter(c=>c.channel.id!==channel.id);
   accounts.push({client:id,channel,token:vault(tokens.refresh_token)});
   save(session,{accounts});
   notice='Connected to '+channel.name;
  }catch{notice='Could not connect. Check consent, the YouTube Data API and the channel.'}
  if(pending===server)pending=null;
  res.end(notice+'. Return to Sunny Studio.');
 });
 pending=server;
 await new Promise((resolve,reject)=>{
  server.once('error',()=>{pending=null;reject(Error('Close the other app using port 8765, then retry sign-in.'))});
  server.listen(8765,'127.0.0.1',resolve);
 });
 setTimeout(()=>{if(pending===server){server.close();pending=null;notice='Sign-in timed out.'}},300000).unref();
 return {url};
}
