import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {read,save} from './research.mjs';
import {revise,revisions} from './revisions.mjs';
import {approvals,allowUpload} from './flow.mjs';

test('Autopilot holds before the first upload and requires an explicit resume or takeover',async()=>{
 for(const decision of ['manual','resume','cancel']){
  const gates=approvals(),state={id:'example',status:'running',hold:true};
  const waiting=allowUpload(state,gates,()=>{},()=>{});
  assert.equal(state.review.stage,'delivery');
  assert.equal(state.uploading,undefined);
  if(decision==='cancel'){gates.stop();await assert.rejects(waiting);continue}
  gates.approve({id:state.id,token:state.review.token,edits:{decision}});
  assert.equal(await waiting,decision==='resume');
  assert.equal(!!state.uploading,decision==='resume');
 }
});

function sample(){
 return {id:randomUUID(),fps:30,title:'Coffee costs',scenes:[1,2,3].map(i=>({id:'shot'+i,chapter:'Cost '+i,narration:'How much does coffee cost?',durationSec:6}))};
}
const op=(kind,value,scene=2,extra='')=>({kind,scene,value,extra});
const direct=(e,changes,b={},deps={})=>revise(e,{scene:0},{role:'Director',action:'manual',changes,...b},deps);

test('Recovered previews survive reload and require a single explicit decision',async(t)=>{
 for(const op of ['accept','discard']){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'paisa-recovery-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const e=sample(),id=e.id,token=randomUUID(),episode={...e,id:randomUUID()};
  save(root+'/'+id+'/episode.json',e);
  save(root+'/'+id+'/result.json',{id,format:'9x16'});
  save(root+'/'+id+'/recovered.json',{token,parent:id,episode,label:'Recovered',skills:{},notes:[]});
  const service=()=>revisions({root,verify:cut=>assert.equal(cut.id,episode.id)});
  const preview=await service()({id,op:'recover'});
  assert.equal(preview.token,token);
  const dest=root+'/'+episode.id+'/result.json';
  assert.equal(fs.existsSync(dest),false);
  await assert.rejects(service()({id,op,token:'wrong'}),/expired/);
  await service()({id,op,token});
  assert.equal(fs.existsSync(dest),op==='accept');
  assert.deepEqual(read(root+'/'+id+'/episode.json'),e);
  await assert.rejects(service()({id,op,token}),/expired/);
  await assert.rejects(service()({id,op:'recover'}),/No recovered/);
 }
});

test('Scoped edits reject locked and out-of-scope changes including structural ones',async()=>{
 const e=sample();e.scenes[1].locked=true;
 await assert.rejects(direct(e,[op('duration','3')]),/locked/);
 await assert.rejects(direct(e,[op('move','3',1)]),/locked/);
 await assert.rejects(direct(e,[op('delete','',1)]),/locked/);
 await assert.rejects(direct(e,[op('duration','3',3)],{scope:1}),/another scene/);
 await assert.rejects(direct(e,[op('music','drive',0)]),/Unlock/);
 await assert.rejects(direct(e,[op('sound','../../bad',1)]),/Unsupported/);
});
test('Director can combine timing, audio and motion updates. Unaffected assets are preserved',async()=>{
 const e=sample();e.scenes[1].art={image:'original'};
 const old=structuredClone(e);
 const result=await revise(e,{}, {action:'chat',role:'Director',message:'Speed up scene two',scope:2}, {
 ask:async()=>({reply:'Preview',changes:[op('transition','quick'),op('duration','4.5'),op('sound','impact'),op('motion','pan')]})});
 assert.equal(result.episode.scenes[1].durationSec,4.5);
 assert.equal(e.scenes[1].art.image,'original');assert.equal(e.scenes[1].sfx[0].file,'sfx/paisa-impact.wav');
 assert.deepEqual(e.scenes[0],old.scenes[0]);assert.deepEqual(e.scenes[2],old.scenes[2]);
});
test('A shot can be restaged without regenerating the artwork or the voice',async()=>{
 const e=sample(),s=e.scenes[1];
 Object.assign(s,{style:'hd-2d',film:{camera:'orbit'},audioFile:'keep.wav',art:{image:'keep.svg'}});
 await direct(e,[op('camera','track'),op('set','street'),op('light','sunset'),op('action','deliver')]);
 assert.deepEqual(s.film,{camera:'track',set:'street',light:'sunset',action:'deliver'});
 assert.equal(s.audioFile,'keep.wav');assert.equal(s.art.image,'keep.svg');
 s.style='pixel-rpg';
 await assert.rejects(direct(e,[op('set','garden')]),/compatible staging/);
});
test('A billed voice regeneration requires opt-in and only receives changed scenes',async()=>{
 const e=sample();e.scenes.forEach(s=>s.audioFile='old.wav');
 const change=op('narration','Kitna?',2,'कितना?');
 await assert.rejects(direct(structuredClone(e),[change]),/Sarvam/);
 await direct(e,[change],{voice:'svc-test',allowSpeech:true},{voice:async input=>{
  assert.deepEqual(input.scenes.map(s=>s.id),['shot2']);return {scenes:[{id:'shot2',durationSec:4,audioFile:'new.wav'}]};
 }});
 assert.deepEqual(e.scenes.map(s=>s.audioFile),['old.wav','new.wav','old.wav']);
});
test('Duplicate, move, and delete preserve unique scene IDs and minimum length',async()=>{
 const e=sample();
 await direct(e,[op('duplicate','')]);assert.equal(new Set(e.scenes.map(s=>s.id)).size,4);
 await direct(e,[op('move','1')]);assert.equal(e.scenes[0].id,'shot2');
 await direct(e,[op('delete','')]);assert.equal(e.scenes.length,3);
 e.scenes.length=1;
 await assert.rejects(direct(e,[op('delete','',1)]),/Keep/);
});
test('Agent output cannot cross permissions. Artwork is limited to requested shots',async()=>{
 const e=sample();
 await assert.rejects(revise(e,{}, {role:'Publisher',message:'x',action:'chat'}, {ask:async()=>({changes:[op('delete','')]})}),/Unsupported/);
 let draws=0;
 await direct(e,[op('redraw','test')],{}, {styleGuide:()=>'',verifyArt:s=>s,ask:async()=>{
  draws++;return {svg:'image',title:'a',focus:'b',ink:'#FFFFFF',accent:'#AABBCC',background:'#111111'};
 }});
 assert.equal(draws,1);assert.equal(e.scenes[1].art.image,'image');assert.equal(e.scenes[0].art,undefined);
});
test('Pending revisions are single use. Restoring keeps original exports and strips publication state',async(t)=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'paisa-edit-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const run=revisions({root,verify(){}});
 const e=sample(),id=e.id;
 save(root+'/'+id+'/episode.json',e);save(root+'/'+id+'/result.json',{id,format:'16x9',movie:'/original.mp4',delivery:{video:'xyz'}});
 save(root+'/'+id+'/package.json',{title:'Original',description:'Text',headline:'WHY',tags:'coffee',scene:0,privacy:'public',revision:'old',cover:'old'});
 const request={op:'preview',action:'manual',role:'Director',scope:2,id,changes:[op('chapter','New')]};
 const discard=await run(request);
 await run({op:'discard',id,token:discard.token});
 await assert.rejects(run({op:'accept',id,token:discard.token}),/expired/);
 assert.equal(fs.readdirSync(root).length,1);
 const r=await run(request);
 const change=await run({op:'accept',id,token:r.token});
 const next=change.result.id;
 assert.equal(change.result.parent,id);assert.equal(change.episode.scenes[1].chapter,'New');
 assert.equal(change.result.movie,undefined);assert.equal(change.result.delivery,undefined);
 const draft=read(root+'/'+next+'/package.json');assert.equal(draft.privacy,'private');assert.equal(draft.revision,undefined);
 assert.deepEqual(read(root+'/'+id+'/episode.json'),e);
 await assert.rejects(run({op:'accept',id,token:r.token}),/expired/);
 const p=await run({op:'preview',action:'restore',source:id,id:next});
 const restored=await run({op:'accept',token:p.token,id:next});
 assert.deepEqual(restored.episode.scenes,e.scenes);assert.equal(restored.result.group,id);
});
