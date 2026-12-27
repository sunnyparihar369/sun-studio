import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readcheck} from '../src/explainer.mjs';
import {validateSpace} from '../src/spatial.mjs';
import {specification} from './spec.mjs';
import {directions} from './explainer-directions.mjs';
import {explainers} from './explainer-examples.mjs';
import {animateShot,compileMotion,retimeMotion} from './creative.mjs';

const camera=['camera',0,0,5,0,0,0,42];
const mark=['subject',0,0,0,.15];
const label=(x,y)=>['label','Title',x,y,22,'#ffffff','#123456'];

test('direction is opt-in and only applies to 3D programs',()=>{
 const config={animation:'spatial',format:'16x9'};
 assert.equal(specification(config).explainer,undefined);
 for(const explainer of Object.keys(directions))assert.equal(specification({...config,explainer}).explainer,explainer);
 assert.equal(specification({...config,animation:'preset',explainer:'atlas'}).explainer,undefined);
 assert.throws(()=>specification({...config,explainer:'constructor'}),/supported explainer/);
});
test('framing checks protect subjects, margins and subtitles in both aspects',()=>{
 for(const [w,h] of [[960,540],[540,960]]){
  const check=(...ops)=>readcheck([camera,...ops],w,h);
  assert.deepEqual(check(mark,label(.5,.13)),{labels:1,subjects:1});
  for(const row of [label(.003,.25),label(.4,.85),['subject',4,0,0,.1]])assert.throws(()=>check(row),/safe area/);
  assert.throws(()=>check(label(.4,.2),label(.4,.21)),/Overlapping/);
  assert.throws(()=>check(mark,label(.5,.5)),/away from the subject/);
  assert.throws(()=>check(['subject',0,0,6,.2]),/behind/);
 }
});
test('unknown materials, worlds and excessive text are rejected at the command boundary',()=>{
 assert.throws(()=>validateSpace([['world','bad']]),/lighting world/);
 assert.throws(()=>validateSpace([['finish','constructor']]),/material finish/);
 assert.throws(()=>validateSpace([['label','A'.repeat(61),.1,.2,17,'#ffffff','#333333']]),/Invalid label/);
});
test('the worker catches clipping introduced only by the other layout',async()=>{
 const input={spatial:true,format:'16x9',fps:30,background:'#102030',frames:15,
  code:"world('gallery-daylight');camera(0,0,5,0,0,0);shape('box',0,0,0,1,1,1,'#ffffff',0,t,0);label('CHECK',W<H?.01:.5,.13);subject(0,0,0);"};
 await assert.rejects(compileMotion(input),/safe area.*portrait/);
 const delayed=input.code.replace("world('gallery-daylight');",'').replace('subject(0,0,0);','')
  .replace('label(', 'if(W<H||i>5)label(');
 await assert.rejects(compileMotion({...input,code:delayed}),/Layout at frame 0.*portrait/);
 await assert.rejects(compileMotion({...input,words:[-1]}),/Invalid word times/);
});
test('director passes the cue clock and recompiles only when the clock changes',async()=>{
 const scene={id:'sample',chapter:'Money',durationSec:2,narration:'Two coins',captions:[{start:.1},{start:.45}]};
 const e={title:'Coins',format:'16x9',fps:30,speechMode:'off',animation:'spatial',explainer:'finance',scenes:[scene]};
 const art={background:'#123456',ink:'#ffffff',accent:'#aaaaaa'};
 const calls=[];
 const compile=async input=>{
  calls.push(input);
  return {hash:'example',frames:60,spatial:true,speakers:false,analysis:{readcheck:{subjects:1}}};
 };
 const ask=async (_,prompt,image)=>{
  if(image)return {pass:true};
  assert.match(prompt,/coinStack/);
  assert.match(prompt,/wordTime/);
  return {beat:'A coin lands',title:'Two',focus:'Coin',code:'const start=wordTime(1,.25);'};
 };
 await animateShot({e,index:0,art,ask,compile});
 assert.equal(calls[0].lighting,directions.finance.lighting);
 assert.deepEqual(calls[0].words,[.1,.45]);
 await retimeMotion(e,compile);
 assert.equal(calls.length,1);
 scene.captions[1].start=.62;
 await retimeMotion(e,compile);
 await retimeMotion(e,compile);
 assert.deepEqual(calls.map(c=>c.words),[[.1,.45],[.1,.62]]);
});
test('all shipped explainer tracks are reproducible from editable programs and include both layout checks',()=>{
 assert.deepEqual(explainers.map(e=>e.id).sort(),Object.keys(directions).sort());
 for(const {id,code,seconds} of explainers){
  const ep=JSON.parse(readFileSync('episodes/explainer-'+id+'.json','utf8'));
  assert.equal(ep.explainer,id);
  const {motionCode:m}=ep.scenes[0];
  assert.equal(m.spatial,true);
  assert.equal(m.code,code);
  assert.equal(m.frames,seconds*ep.fps);
  assert.equal(m.analysis.readcheck.alternate,m.frames);
  assert.ok(m.analysis.readcheck.labels&&m.analysis.readcheck.subjects);
  const frames=JSON.parse(gunzipSync(readFileSync('public/motion/'+m.hash+'.json.gz')));
  assert.equal(frames.length,m.frames);
  for(const i of [0,Math.floor(m.frames/2),m.frames-1]){
   validateSpace(frames[i]);
   readcheck(frames[i],960,540);
  }
 }
});
