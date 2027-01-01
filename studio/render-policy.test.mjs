import test from 'node:test';
import assert from 'node:assert/strict';
import {eligible,capacity,preferred,summarize} from '../scripts/render-policy.mjs';
import {compactTrack,samples} from '../src/cinema/sampling.mjs';
import {held} from '../src/direct-frames.mjs';
import {renderSession} from './render-session.mjs';

test('only clean, opaque film shots without overlays can bypass the compositor',()=>{
 const motionCode={hash:'5'.repeat(64),frames:30};
 const s={motionCode,art:{background:'#ffffff'},film:{number:1},transition:'cut',cleanPlate:true};
 assert.equal(eligible(s,30),true);
 assert.equal(eligible(s,29),false);
 for(const change of [{film:{number:0}},{film:{number:2}},{film:null},{transition:'quick'},
  {cleanPlate:false},{captions:[{}]},{art:{background:'#aabbcc00'}},{motionCode:{...motionCode,assets:['abc']}}]){
  assert.equal(eligible({...s,...change},30),false);
 }
});
test('sampling reuses exact geometry without blending through a cut',()=>{
 const before=Array.from({length:4},(_,i)=>[['mesh',[1,2,3,4,5,6,7,8,9],'#abcdef'],['begin',i,0,0,0,0,0,1]]);
 const track=compactTrack(structuredClone(before));
 assert.equal(track[0][0],track[2][0]);assert.notEqual(track[0][1],track[1][1]);
 assert.deepEqual([...samples(track,1,.1,30,'cinematic',[2])],[...samples(before,1,.1,30,'cinematic',[2])]);
});
test('a sampled hold is reusable only away from either motion edge',()=>{
 const data=compactTrack([0,1,1,1,1,2].map(x=>[['rect',x,0,1,1,0,'#fff']]));
 assert.deepEqual(data.map((_,i)=>held(data,i,'draft')),[false,false,false,true,false,false]);
 assert.equal(held(data,2,'live'),true);
});
test('scheduler limits memory, avoids marginal speedups and reports tail latency',()=>{
 const gb=1024**3;
 assert.equal(capacity(3840,2160,true,gb,8,8*gb),1);
 assert.equal(capacity(854,480,false,8*gb,8,16*gb),4);
 assert.equal(capacity(854,480,true,8*gb,3,16*gb),1);
 assert.equal(preferred([{workers:4,ms:100},{workers:2,ms:104},{workers:1,ms:110}]),2);
 assert.equal(summarize([22,2,1]).p50,2);
});
test('only a private, in-tree batch request can reach the worker',()=>{
 const bridge=renderSession(new Set(),()=>{});
 let response;
 const c={stdin:{end:value=>response=value}};
 assert.equal(bridge.handle('ordinary log',c),false);
 assert.equal(bridge.handle('[studio-batch '+bridge.channel+'] ../batch-fake/render.json',c),true);
 assert.equal(response,'stop\n');
});
