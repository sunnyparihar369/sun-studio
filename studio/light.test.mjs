import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createCanvas} from '@napi-rs/canvas';
import {paintFrame,validateFrame,takeAssets} from '../src/motion.mjs';

test('light studies accept only known compositions and bounded phase and warmth',()=>{
 for(const bad of [['study','x',0,1],['study','medusa',NaN,1],['study','orbit',1.1,0],
    ['study','orbit',0,'0'],['study','medusa',0,-1],['study','orbit',0]]){
  assert.throws(()=>validateFrame([bad]));
 }
 assert.throws(()=>validateFrame([['rect',0,0,20,20,0,'#222'],['study','orbit',.5,0]]));
});

test('Follow the Light uses seekable code-only tracks in either format',()=>{
 const episode=JSON.parse(readFileSync('episodes/studio-follow-light.json','utf8'));
 for(const scene of episode.scenes){
  const track=JSON.parse(gunzipSync(readFileSync('public/motion/'+scene.motionCode.hash+'.json.gz')));
  assert.equal(track.length,scene.durationSec*episode.fps);
  track.forEach(validateFrame);
  assert.deepEqual(takeAssets(track),[]);
  for(const [w,h] of [[960,540],[540,960]]){
   const c=createCanvas(w/4,h/4),ctx=c.getContext('2d');
   const draw=frame=>{
    paintFrame(ctx,track[frame],w,h,'#050913');
    return Buffer.from(c.data());
   };
   const a=draw(20),b=draw(track.length-25);
   assert.ok(!a.equals(b));
   assert.ok(a.equals(draw(20)));
  }
 }
});
