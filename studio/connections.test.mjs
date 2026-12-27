import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {askAgent,decode,sessionResult,providerBusy} from './providers.mjs';
import {findPages,reel,checkCaption} from './instagram.mjs';
import {chooseDestinations,deliverAll,receiptPath,receipts} from './destinations.mjs';
import {youtubeRecords} from './channel.mjs';
import {autoSettings} from './flow.mjs';
const schema={type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false};
const temp=t=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'studio-test-'));
 t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 return d;
};
test('All provider adapters pass schema, model and frame without putting prompts on the command line',async t=>{
 const dir=temp(t),image=path.join(dir,'frame.png');
 fs.writeFileSync(image,'fixture');
 for(const id of ['codex','claude','opencode']){
  const env='PAISA_'+id.toUpperCase()+'_PATH',prior=process.env[env];
  const runner=path.join(dir,id+'.mjs');
  fs.writeFileSync(runner,[
   "import fs from 'node:fs';",
   "const input=fs.readFileSync(0,'utf8'),args=process.argv.slice(2);",
   "if(!input.includes('private prompt')||args.join(' ').includes('private prompt')||!args.includes('test-model'))process.exit(2);",
   id==='codex'?"if(!args.includes('--image')||!fs.existsSync('shape.json'))process.exit(3);fs.writeFileSync('answer.json',JSON.stringify({ok:true}))":
   id==='claude'?"if(!args.includes('--tools')||JSON.parse(input).message.content[0].type!=='image')process.exit(4);console.log(JSON.stringify({type:'result',result:JSON.stringify({ok:true})}))":
   "if(!args.includes('--file')||!process.env.OPENCODE_PERMISSION.includes('deny'))process.exit(5);console.log(JSON.stringify({type:'text',part:{text:JSON.stringify({ok:true})}}))"
  ].join('\n'));
  process.env[env]=runner;
  try{
   const config={id,model:'test-model'};
   const output=await askAgent(schema,'private prompt',{image,config});
   assert.deepEqual(output,{ok:true});assert.equal(providerBusy(),false);
   await assert.rejects(askAgent(schema,'x',{config:{id,model:'--bad-flag'}}),/model ID/);
  }finally{if(prior===undefined)delete process.env[env];else process.env[env]=prior}
 }
});
test('Reject invalid results and handle OpenCode streaming and Claude JSON fences',()=>{
 const line=text=>JSON.stringify({type:'text',part:{text}});
 assert.deepEqual(decode('opencode',schema,line('{"ok":')+'\n'+line('true}')),{ok:true});
 assert.deepEqual(decode('claude',schema,JSON.stringify({type:'result',result:'\x60\x60\x60json\n{"ok":true}\n\x60\x60\x60'})),{ok:true});
 assert.throws(()=>decode('opencode',schema,line('{"name":"bad"}')),/invalid field/);
 assert.throws(()=>decode('claude',schema,'{}'),/no usable/);
 assert.throws(()=>decode('claude',schema,'{"is_error":true}'),/rejected/);
});
test('Recovered OpenCode results must belong to this exact call and end with an assistant answer',()=>{
 const event={info:{title:'paisa-nonce'},messages:[{info:{role:'assistant'},parts:[{type:'text',text:'{"ok":true}'}]}]};
 assert.throws(()=>sessionResult(event,'paisa-different'),/this request/);
 assert.equal(decode('opencode',schema,sessionResult(event,'paisa-nonce')).ok,true);
 event.messages[0].info.role='user';
 assert.throws(()=>sessionResult(event,'paisa-nonce'),/complete/);
});
const yt={key:'youtube:UC_a',id:'UC_a',name:'A',platform:'youtube'};
const ig={key:'instagram:9',id:'9',name:'@nine',platform:'instagram'};
const yt2={...yt,key:'youtube:UC_b',id:'UC_b',name:'B'};
test('Existing YouTube account and legacy receipts remain bound to the original channel',t=>{
 const legacy={channel:yt,token:'secret'};
 assert.equal(youtubeRecords(legacy)[0],legacy);
 assert.equal(youtubeRecords({accounts:[legacy,{channel:yt2}]}).length,2);
 const root=temp(t)+'/';
 fs.writeFileSync(root+'upload.json',JSON.stringify({channelId:yt.id,video:'one',complete:true,location:'private-url'}));
 assert.notEqual(receiptPath(root,yt2),receiptPath(root,yt));
 assert.notEqual(receiptPath(root,yt2),receiptPath(root,ig));
 const sent=receipts(root,[yt,yt2,ig]);
 assert.equal(sent.length,1);assert.equal(sent[0].key,yt.key);
 assert.equal(sent[0].location,undefined);
});
test('Multi-account Autopilot requires deliberate Instagram consent and valid accounts',()=>{
 const available=[ig,yt,yt2],caps={agentReady:true,sarvam:true};
 const b={action:'autopilot',startOne:true,destinations:[yt.key,ig.key],voice:'svc-id',privacy:'private',format:'9x16',kids:'no',synthetic:'yes'};
 assert.throws(()=>autoSettings(b,available,caps),/public/);
 const run=autoSettings({...b,instagramNow:true},available,caps);
 assert.deepEqual(run.destinations,b.destinations);assert.equal(run.privacy,'private');
 assert.throws(()=>autoSettings({...b,instagramNow:true,kind:'long',duration:901},available,caps),/15 minutes/);
 assert.equal(autoSettings({...b,instagramNow:true,destinations:[ig.key],kids:''},available,caps).privacy,'public');
 for(const keys of [[],[yt.key,yt.key],['youtube:missing']])assert.throws(()=>chooseDestinations(keys,available,true));
});
test('A single failure keeps successful deliveries. A cancelled job cannot advance to another channel',async()=>{
 const targets=[yt,ig,yt2],sent=[];
 const d=await deliverAll(targets,async t=>{sent.push(t.key);if(t===ig)throw Error('expired');return t.id});
 assert.deepEqual(d.results.map(x=>x.complete),[true,false,true]);
 assert.equal(d.complete,false);
 let count=0;
 await assert.rejects(deliverAll(targets,async()=>{count++},()=>{if(count)throw Error('stop')}),/stop/);
 assert.equal(count,1);
});
test('Meta imports only linked professional accounts and paginates without following untrusted URLs',async()=>{
 const item={id:'3',name:'page',access_token:'page token',instagram_business_account:{id:'9',username:'nine'}};
 const r=await findPages('user',async(t,path,q)=>{
  assert.equal(path,'me/accounts');
  return q.after?{data:[item]}:{data:[{name:'No account'}],paging:{next:'ignored',cursors:{after:'cursor'}}};
 });
 assert.deepEqual(r,[{id:'9',username:'nine',page:'page',pageId:'3',token:'page token'}]);
 assert.throws(()=>checkCaption('a'.repeat(2201)));
});
test('Reel uses local upload, waits for processing, and never republishes after a lost confirmation',async()=>{
 let uploads=0,creates=0,publishes=0,checks=0;
 const record={};
 const args={id:'9',token:'token',caption:'caption',file:'local.mp4',record,commit(){},progress(){},wait:async()=>{},
  send:async(token,id,file)=>{assert.equal(file,'local.mp4');uploads++},
  call:async(t,path,p)=>{
   if(path==='9/media'){creates++;assert.equal(p.upload_type,'resumable');assert.equal(p.media_type,'REELS');return {id:'77'}}
   if(path==='77')return {status_code:['IN_PROGRESS','FINISHED','FINISHED','PUBLISHED'][checks++]};
   assert.equal(path,'9/media_publish');assert.equal(p.creation_id,'77');publishes++;throw Error('lost response');
  }};
 await assert.rejects(reel(args),/lost/);
 await assert.rejects(reel(args),/unconfirmed/);
 await reel(args);await reel(args);
 assert.equal(record.complete,true);
 assert.deepEqual([uploads,creates,publishes],[1,1,1]);
});
