import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {vault} from './vault.mjs';

const required=(ok,message)=>{if(!ok)throw Error(message)};
const field=(value,max=120)=>{
 required(typeof value==='string'&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value),'Invalid voice setting.');
 return value.trim();
};
const kinds=['openai','elevenlabs','google','sarvam','compatible','custom'];
const headers=/^(authorization|xi-api-key|api-key|x-goog-api-key|api-subscription-key|x-[a-z0-9-]{1,60})$/i;
export function normalizeProfile(b){
 const kind=b.kind;
 required(kinds.includes(kind),'Unknown speech service.');
 const p={kind,name:field(b.name),model:field(b.model||''),voice:field(b.voice||''),language:field(b.language||'',32)};
 required(p.name&&((p.voice&&p.model)||kind==='custom'||(kind==='google'&&p.voice)),'Enter a profile name, model and voice.');
 if(kind==='google'||kind==='sarvam')required(p.language,'Choose a language code.');
 if(kind==='sarvam'&&p.voice.startsWith('svc-'))required(/^svc-[\w-]+$/.test(p.voice),'Invalid Sarvam voice.');
 if(['custom','compatible'].includes(kind)){
  let u;
  try{u=new URL(field(b.url,1024))}catch{throw Error('Enter the full speech URL.')}
  required((u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))&&!u.username&&!u.password&&!u.hash&&!u.search,'Use HTTPS or local HTTP without credentials, query or fragment.');
  p.url=u.href;
 }
 if(kind==='custom'){
  p.header=field(b.header||'Authorization');
  required(headers.test(p.header),'Use Authorization, API-Key or an X- header.');
  p.bearer=b.bearer===true;
  p.response=field(b.response||'');
  required(!p.response||/^[\w-]+(\.[\w-]+)*$/.test(p.response),'Use a dotted JSON audio path.');
  let body;
  try{body=JSON.parse(b.body)}catch{throw Error('Enter a valid JSON request.')}
  required(body&&typeof body==='object'&&!Array.isArray(body)&&JSON.stringify(body).includes('{{text}}')&&b.body.length<10000,'Include {{text}} in your JSON object.');
  p.body=body;
 }
 return p;
}

export function voiceStore(file='out/voice-profiles.json',protect=process.platform==='win32'?vault:null){
 const session=new Map();
 const read=()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
 function save(rows){
  const tmp=file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(rows),{mode:0o600});
  fs.renameSync(tmp,file);
 }
 const all=()=>[...read(),...session.values()];
 function list(){
  return all().map(({id,name,kind})=>({id,name:name+' · '+kind,profile:true,session:session.has(id)}));
 }
 function create(b){
  const p=normalizeProfile(b),key=field(b.key||'',4096);
  required(!key||/^[\x21-\x7e]+$/.test(key),'Use a single-line API key.');
  required(key||['custom','compatible'].includes(p.kind),'Enter your API key.');
  required(!key||!JSON.stringify(p).includes(key),'Use the API key field only.');
  required(!all().some(row=>row.name.toLowerCase()===p.name.toLowerCase()),'Choose a different profile name.');
  const id='tts-'+randomUUID();
  if(!protect||b.session===true)session.set(id,{id,...p,key});
  else save([...read(),{id,name:p.name,kind:p.kind,secret:protect(Buffer.from(JSON.stringify({...p,key}),'utf8').toString('base64'))}]);
  return id;
 }
 function resolve(id){
  if(session.has(id))return session.get(id);
  const row=read().find(p=>p.id===id);
  required(row&&protect,'Voice profile unavailable. Choose another voice.');
  return {...JSON.parse(Buffer.from(protect(row.secret,true),'base64').toString('utf8')),id};
 }
 function remove(id){
  if(!session.delete(id))save(read().filter(p=>p.id!==id));
 }
 return {create,list,resolve,remove,persistent:!!protect};
}
