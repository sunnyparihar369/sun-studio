import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {available,design,palette,cue,applyMix,routeNote,summarize} from './post.mjs';
import {revise} from './revisions.mjs';

const episode=()=>({fps:60,scenes:[
 {id:'a',chapter:'Price',durationSec:3,film:{beat:'A coin changes hands',set:'market'}},
 {id:'b',chapter:'Result',durationSec:5,motionCode:{},locked:true},
 {id:'c',chapter:'End',durationSec:4,sfx:[{file:'custom.wav'}]}]});

test('Checked Earshot takes exist and alternate with frame-precise sync',{skip:!available()},()=>{
 for(const takes of Object.values(palette))for(const fx of takes)assert.ok(existsSync('public/'+fx.file));
 const s=episode().scenes[0];
 for(const fps of [30,60]){
  const first=cue('coin',s,1.5,fps),second=cue('coin',s,1.5,fps,1);
  assert.notEqual(first.file,second.file);
  assert.ok(Math.abs(first.sync-1.5)<=.5/fps);
  assert.equal(cue('street',s,1.5,fps).atSec,0);
 }
});
test('Sound planning respects locked and hand-edited shots and manual muting',{skip:!available()},async()=>{
 const e=episode();
 const cues=await design(e,'pixel-rpg');
 assert.deepEqual(cues.map(x=>x.effect),['street','pixel']);
 assert.throws(()=>applyMix(e,cues,{levels:[1,2]}));
 assert.ok(!e.scenes[0].sfx);
 applyMix(e,cues,{levels:[0,.22]});
 assert.equal(e.scenes[0].sfx.length,1);
 assert.equal(e.scenes[0].sfx[0].volume,.22);
 assert.equal(e.scenes[2].sfx[0].file,'custom.wav');
});
test('Sound Designer can revise scene effects without changing other shots',{skip:!available()},async()=>{
 const e=episode();e.scenes=e.scenes.slice(0,1);
 await revise(e,{}, {role:'Sound Designer',scope:1,changes:[
  {kind:'sound',scene:1,value:'coin',extra:'1.5'},
  {kind:'level',scene:1,value:'0.5'}
 ]},{});
 assert.equal(e.scenes[0].sfx[0].volume,.24);
});
test('A custom Earshot request can use an audited take and fall back to the palette',{skip:!available()},async()=>{
 const e=episode(),ask=async()=>({shots:[{scene:1,at:2,ambience:'none',effect:'click',custom:'a camera shutter'}]});
 const custom=await design(e,'original',ask,()=>{},async()=>({'a camera shutter':[{...palette.click[0],design:'camera/shutter'}]}));
 assert.equal(custom[0].design,'camera/shutter');
 const fallback=await design(e,'original',ask,()=>{},async()=>({'a camera shutter':null}));
 assert.equal(fallback[0].effect,'click');
});
test('Timestamped critique routes to the right scene and flags complete silence',()=>{
 const e=episode();
 assert.equal(routeNote(e,{at:2.96}).role,'Art director');
 assert.equal(routeNote(e,{at:3}).role,'Creative Animator');
 assert.equal(routeNote(e,{at:4,audio:true}).role,'Sound Designer');
 const report=summarize(e,{samples:8,times:[.5,3],issues:[],audio:[{rms:-90,peak:-79,lufs:null}]});
 assert.equal(report.shots.length,2);
 assert.equal(report.issues[0].blocking,true);
 assert.equal(report.loudness,null);
});
