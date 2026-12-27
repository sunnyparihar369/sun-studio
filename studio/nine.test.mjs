import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createCanvas} from '@napi-rs/canvas';
import {paintFrame,validateFrame,takeAssets} from '../src/motion.mjs';
import {gallopPose} from '../src/cinema/gallop.mjs';

test('Nine Lives plants all four paws in turn and clears the ground on recovery',()=>{
 for(const [chapter,length,period,scroll] of [[2,100,15,10],[6,150,18,493/149],[7,150,14,19]]){
  const contacts=new Set();
  let prev,airborne=0;
  for(let frame=0;frame<length;frame++){
   const pose=gallopPose(chapter,frame);
   if(!pose.feet.some(foot=>foot.planted))airborne++;
   for(const [i,paw] of pose.feet.entries()){
    assert.ok([...paw.mid,...paw.toe,...paw.anchor].every(Number.isFinite));
    const bottom=paw.y+pose.k*Math.hypot(paw.pad*Math.cos(paw.angle),11.3*Math.sin(paw.angle));
    assert.ok(bottom<=paw.ground+1e-6);
    if(paw.planted){
     contacts.add(i);
     assert.ok(Math.abs(paw.ground-bottom)<1e-6);
     if(prev?.feet[i].planted)assert.ok(Math.abs(paw.x-prev.feet[i].x+scroll)<1e-6);
    }else if(paw.age>.3&&paw.age<.93)assert.ok(bottom<paw.ground-1);
    // A folded leg must stay below its own shoulder or hip.
    assert.ok(paw.mid[1]>paw.root[1]);
   }
   prev=pose;
  }
  assert.equal(contacts.size,4);
  assert.ok(airborne>=Math.floor(length/period)*2)
 }
});

test('Nine Lives only accepts a known chapter and normalized playhead at frame start',()=>{
 for(const bad of [[0,0],[10,0],['1',.1],[3.1,.12],[2,NaN],[3,.1,1],[1,-1],[9,1.3]]){
  assert.throws(()=>validateFrame([['chase',...bad]]))
 }
 assert.throws(()=>validateFrame([['rect',0,0,100,100,0,'#eee'],['chase',1,.5]]))
});

test('Nine Lives contains nine independent, deterministic shots without image inputs',()=>{
 const e=JSON.parse(fs.readFileSync('episodes/studio-nine-lives.json','utf8'));
 assert.equal(e.scenes.length,9);
 let n=0;
 for(const [i,s] of e.scenes.entries()){
  const track=JSON.parse(gunzipSync(fs.readFileSync('public/motion/'+s.motionCode.hash+'.json.gz')));
  track.forEach(validateFrame);
  assert.deepEqual(takeAssets(track),[]);
  assert.deepEqual(track[0],[['chase',i+1,0]]);
  assert.deepEqual(track.at(-1),[['chase',i+1,1]]);
  const canvas=createCanvas(384,216);
  function paint(k){
   paintFrame(canvas.getContext('2d'),track[k],960,540,s.art.background,{},createCanvas);
   return Buffer.from(canvas.data())
  }
  const a=paint(5);
  assert.ok(!a.equals(paint(track.length-10)));
  assert.ok(a.equals(paint(5)));
  assert.equal(track.length,Math.round(s.durationSec*e.fps));
  n+=track.length
 }
 assert.equal(n,e.fps*40)
});
