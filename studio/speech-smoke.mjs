// Opt-in smoke fixture. All speech requests go to this local server.
import assert from 'node:assert/strict';
import http from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
export async function speechSmoke(post,url){
 const data=Buffer.alloc(36044);
 data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);
 data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
 data.writeUInt32LE(24000,24);data.writeUInt32LE(48000,28);data.writeUInt16LE(2,32);
 data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(data.length-44,40);
 const requests=[];
 const mock=http.createServer(async(req,res)=>{
  let raw='';for await(const chunk of req)raw+=chunk;
  requests.push({key:req.headers.authorization,...JSON.parse(raw)});res.end(data);
 });
 await new Promise(ok=>mock.listen(0,'127.0.0.1',ok));
 let id;
 try{
  const profile=await post('/voice-profile',{op:'create',name:'Local smoke '+mock.address().port,
   kind:'compatible',url:'http://127.0.0.1:'+mock.address().port+'/v1/audio/speech',voice:'test',model:'fixture',
   key:'local-mock-credential',session:true});
  id=profile.id;
  const sample=await post('/voice-profile',{op:'preview',id,text:'Listen to this sample.'});
  const resp=await fetch(url+sample.url);
  assert.equal(Buffer.from(await resp.arrayBuffer()).toString('ascii',0,4),'RIFF');
  let state=await post('/run',{action:'build',source:'template',file:'studio-duel.json',style:'original',
   voice:id,format:'16x9',animation:'preset',quality:480});
  const start=Date.now();
  while(state.status==='running'&&Date.now()-start<60000){
   const r=state.review;
   if(r)await post('/approve',{token:r.token,id:state.id,edits:{title:r.title,lines:r.lines,labels:r.labels}});
   await delay(125);
   state=await fetch(url+'/status').then(r=>r.json());
  }
  assert.equal(state.status,'done',state.error);
  assert.ok(!JSON.stringify(state).includes('local-mock-credential'));
  const scene=state.episode.scenes[0];
  assert.ok(scene.audioFile.endsWith('.wav')&&scene.voiceSeconds>0);
  assert.equal(scene.motionCode.frames,Math.round(scene.durationSec*30));
  assert.equal(requests.length,2);
  assert.ok(requests.every(r=>r.key==='Bearer local-mock-credential'&&r.voice==='test'&&r.model==='fixture'));
  const recording=await post('/recording',{data:data.toString('base64')});
  const preview=await post('/revise',{id:state.id,op:'preview',action:'manual',role:'Director',scope:1,
   changes:[{scene:1,kind:'recording',value:recording.id}]});
  assert.ok(preview.episode.scenes[0].audioFile.endsWith(recording.id+'.wav'));
  await post('/revise',{id:state.id,op:'discard',token:preview.token});
  assert.equal(requests.length,2);
  console.log('Speech sample, narrated 3D preview, retiming and file import passed');
 }finally{
  mock.close();
  if(id)await post('/voice-profile',{op:'remove',id}).catch(()=>{});
 }
}
