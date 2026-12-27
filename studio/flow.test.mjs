import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {approvals,applyScript,applyVisuals,autoSettings,automate,choosePitch,manualSource} from './flow.mjs';

test('Manual builds require either explicit template selection or a nonempty idea',()=>{
 const file='sample-petrol-pump.json', from=body=>manualSource(body,[file]);
 for(const source of ['scratch','research']){
  assert.throws(()=>from({source,brief:'   '}));
  assert.throws(()=>from({source,brief:'My idea',file}));
  assert.deepEqual(from({source,brief:' My idea ',hook:' Hi '}),{brief:'My idea',hook:'Hi',file:undefined});
 }
 for(const body of [{file},{source:'template'},{source:'template',file:'missing'},{source:'template',file,brief:'My idea'}])assert.throws(()=>from(body));
 assert.deepEqual(from({source:'template',file}),{file,brief:'',hook:''});
});

const channel={id:'owned',name:'test'};
const config={sarvam:true,codex:true};
const values={action:'autopilot',startOne:true,channelId:'owned',voice:'svc-id',format:'9x16',privacy:'public',kids:'no',synthetic:'yes'};
const settings=autoSettings(values,channel,config);
const idea={topic:'Sample economics',hook:'What remains?',verify:'Use assumptions',ids:['a']};
const pitches={time:Date.now(),query:'finance',ideas:[idea],videos:[{id:'a',title:'Sample'}]};
const services={getReport:()=>({report:pitches,settings:{query:'finance'}}),decide:async()=>({index:0,style:'original',reason:'fits'})};
function context(){
 const actions=[];
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'paisa-run-'));
 afterCleanup.add(dir);
 return {dir,actions,guard(){},history:()=>[],styles:['original'],progress(){},
 authenticate:async s=>{assert.equal(s.channelId,channel.id);actions.push('authenticate')},
 build:async plan=>{assert.equal(plan.hook,idea.hook);actions.push('create')},
 deliver:async()=>{actions.push('deliver');return {video:'mock'}}};
}
test('Autopilot requires one authorized run and the selected channel, active narration and declarations',()=>{
 for(const change of [{startOne:false},{channelId:'wrong'},{voice:''},{kids:''},{synthetic:''},{action:'build'}]){
  assert.throws(()=>autoSettings({...values,...change},channel,config));
 }
 assert.throws(()=>autoSettings(values,channel,{...config,sarvam:false}));
});
test('Manual review blocks until a unique current approval, remains paused on error, and cancels',async()=>{
 const g=approvals(),s={id:'1',status:'running'};let passed=false;
 const paused=g.pause(s,'script',{},v=>assert.ok(v.ok)).then(()=>{passed=true});
 const body={id:s.id,token:s.review.token,edits:{ok:true}};
 assert.throws(()=>g.approve({...body,token:'stale'}));
 assert.throws(()=>g.approve({...body,edits:{ok:false}}));
 assert.equal(passed,false);g.approve(body);await paused;assert.ok(passed);
 const visuals=g.pause(s,'visuals',{},()=>{});
 assert.throws(()=>g.approve(body));
 g.stop();await assert.rejects(visuals,/cancelled/);
});
test('Approved script, voice and headline become render inputs',()=>{
 const e={scenes:[{art:{title:'a',focus:'b'},narration:'old',captions:[{}]}]};
 applyScript(e,null,{title:'Name',lines:[{caption:'hook',spoken:'spoken'}]},true);
 applyVisuals(e,{labels:[{title:'A',focus:'B'}]});
 assert.deepEqual(e.scenes[0],{art:{title:'A',focus:'B'},narration:'hook',speechText:'spoken'});
});
test('A blocked critic report stops Autopilot before packaging or uploading',async()=>{
 const ctx=context();
 ctx.build=async()=>{ctx.actions.push('create');return {blocked:true}};
 assert.equal(await automate(settings,ctx,services),false);
 assert.deepEqual(ctx.actions,['authenticate','create']);
});
test('One automatic run selects one unused pitch and delivers once without approval',async()=>{
 const ctx=context();await automate(settings,ctx,services);
 assert.deepEqual(ctx.actions,['authenticate','create','deliver']);
 await assert.rejects(choosePitch(pitches,[idea],ctx.styles,services.decide),/unused/);
});
test('Missing evidence, cancellation, failed production and account changes block delivery',async()=>{
 for(const fail of ['account','empty','render','cancel']){
  const ctx=context();
  if(fail==='account')ctx.authenticate=async()=>{throw Error('account')};
  if(fail==='render')ctx.build=async()=>{throw Error('render')};
  if(fail==='cancel'){let stopped=false;ctx.guard=()=>assert.ok(!stopped);ctx.build=async()=>{stopped=true}}
  const svc=fail==='empty'?{...services,refresh:async()=>({...pitches,ideas:[]}),getReport:()=>({settings:{}})}:services;
  await assert.rejects(automate(settings,ctx,svc));assert.ok(!ctx.actions.includes('deliver'));
 }
});
const afterCleanup=new Set();
after(()=>{for(const d of afterCleanup)fs.rmSync(d,{recursive:true,force:true})});
