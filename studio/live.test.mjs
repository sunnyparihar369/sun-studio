import assert from 'node:assert/strict';
import test from 'node:test';
import {conversation} from './live.mjs';
import {approvals} from './flow.mjs';

function fixture(ask,mode='manual'){
 const job={id:'job',status:'running',mode,agents:[]};
 const chat=conversation(job,null,ask);
 const e={title:'Chai',duration:10,fps:30,scenes:[1,2].map(i=>({durationSec:5,narration:'Opening '+i,speechText:'Voice '+i}))};
 const body={id:'job',role:'Script editor',message:'Hook them within 10 seconds'};
 const art={direction:'Original'};
 return {chat,job,body,e,art};
}
const rewrite={reply:'Start with the missing money.',direction:'',lines:[{shot:1,caption:'Where did ₹15 go?',spoken:'पंद्रह रुपये कहाँ गए?'}]};

test('Writing notes revise only the targeted lines, including spoken words and receipts',async()=>{
 const {chat,body,e,art}=fixture(async(_,p)=>{assert.match(p,/10 seconds/);return rewrite});
 const item=chat.direction(body);
 assert.equal(item.status,'queued');
 const other=structuredClone(e.scenes[1]);
 await chat.edit(e,art,'svc-001',true);
 assert.equal(item.status,'applied');
 assert.equal(item.before,'Opening 1');
 assert.equal(item.after,rewrite.lines[0].caption);
 assert.equal(e.scenes[0].speechText,rewrite.lines[0].spoken);
 assert.equal(e.scenes[1].narration,other.narration);
 assert.equal(e.scenes.reduce((a,b)=>a+b.durationSec,0),10);
 assert.equal(chat.queued(),undefined);
});
test('Follow-up during a model turn stays queued and uses the updated draft',async()=>{
 let resolve;let calls=0;
 const {chat,body,e,art}=fixture(async(_,p)=>{
  if(!calls++)return new Promise(r=>resolve=r);
  assert.match(p,/Where did ₹15 go/);
  return {...rewrite,lines:[],direction:'Show steam'};
 });
 chat.direction(body);
 const first=chat.edit(e,art,'',false);
 const second=chat.direction({...body,role:'Director',message:'Visualize this'});
 resolve(rewrite);await first;
 assert.equal(chat.queued(),second);
 await chat.edit(e,art,'',false);
 assert.equal(art.direction,'Show steam');assert.equal(second.status,'applied');
});
test('Questions do not edit and approvals cannot be bypassed',async()=>{
 const {job,chat,body,e}=fixture(async()=>({reply:'A question could work.'}));
 const old=structuredClone(e);job.episode=e;
 const gates=approvals();const pause=gates.pause(job,'script',{},()=>{});
 chat.stage('review');
 const token=job.review.token;
 assert.equal((await chat.question(body)).status,'answered');
 assert.deepEqual(job.episode,old);assert.equal(job.review.token,token);
 assert.throws(()=>chat.direction(body));
 assert.throws(()=>chat.direction({...body,id:'old'},true));
 gates.approve({id:'job',token,edits:{}});await pause;
 chat.stage('locked');
 assert.throws(()=>chat.direction(body));assert.throws(()=>chat.direction({...body,role:'Publisher'}));
});
test('Mid-shot direction triggers another pass and follows subsequent shots',()=>{
 const {chat,body}=fixture();
 chat.stage('animation',3);
 assert.equal(chat.visualNotes(),'');
 assert.throws(()=>chat.direction(body));
 const note=chat.direction({...body,role:'Director',message:'Follow the steam'});
 const shot={film:{beat:'Closeup of tea'}};
 assert.equal(chat.completeVisual(shot),false);
 assert.match(chat.visualNotes(),/Follow the steam/);
 assert.equal(note.status,'working');
 assert.equal(chat.completeVisual(shot),true);
 assert.equal(note.status,'applied');
 chat.stage('animation',4);
 assert.match(chat.visualNotes(),/Follow the steam/);
 chat.close();assert.throws(()=>chat.direction({...body,role:'Director'}));
});
test('Invalid patches are atomic and stop Autopilot before publication',async()=>{
 const {chat,body,e,art}=fixture(async()=>({...rewrite,lines:[...rewrite.lines,{shot:9,caption:'Extra',spoken:'No'}]}),'auto');
 const before=structuredClone(e);
 const note=chat.direction(body);
 await assert.rejects(chat.edit(e,art,'',true),/Invalid script/);
 assert.deepEqual(e,before);assert.equal(note.status,'failed');
});
test('An answer arriving after cancellation cannot alter the script',async()=>{
 let ready;
 const {chat,job,body,e,art}=fixture(()=>new Promise(r=>ready=r));
 const item=chat.direction(body);
 const run=chat.edit(e,art,'',false);
 job.status='cancelled';chat.close();ready(rewrite);
 await assert.rejects(run);assert.equal(e.scenes[0].narration,'Opening 1');assert.equal(item.status,'stopped');
});
