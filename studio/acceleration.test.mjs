import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {rigFixture} from './rig-fixture.mjs';
import {modelLibrary} from '../src/models.mjs';
import {modelIds,inspectGLB} from '../src/model-file.mjs';
import {validateSpace} from '../src/spatial.mjs';
import {continuity} from './continuity.mjs';
import {checkMarks} from './markup.mjs';

const id='a'.repeat(64);
test('continuity detects isolated flashes and local pops but respects cuts and sustained changes',()=>{
 const off=Buffer.alloc(30*30*3),on=Buffer.alloc(off.length,245);
 const pop=off.map((_,i)=>i%90<30&&i<900?240:0);
 const scan=(list,cuts=[])=>{
  const c=continuity(30,30,cuts,3);
  list.forEach((data,i)=>c.push(data,i));return c.issues.map(g=>[g.kind,g.frame]);
 };
 assert.deepEqual(scan([off,on,off]),[['Flash',1]]);
 assert.deepEqual(scan([off,pop,off]),[['Pop',1]]);
 for(const cuts of [[1],[2]])assert.deepEqual(scan([off,pop,off],cuts),[]);
 assert.deepEqual(scan([off,on,on,off,off]),[]);
});
test('markup stays within the active take and normalized frame bounds',()=>{
 const motion={hash:id,frames:15},mark={hash:id,frame:7,strokes:[[0,450,810,1000]]};
 assert.deepEqual(checkMarks(mark,motion),[0,45,81,100]);
 for(const mismatch of [{hash:'x'},{frame:15},{frame:-1},{strokes:[[1]]},{strokes:[[0,1001]]},{strokes:[Array(4002).fill(3)]}]){
  assert.throws(()=>checkMarks({...mark,...mismatch},motion));
 }
});
test('GLBs require local IDs and self-contained assets',()=>{
 assert.throws(()=>inspectGLB(rigFixture(true)),/external/);
 assert.throws(()=>modelIds([[['model','../bad']]]));
 const shot=[['camera',0,1,4,0,1,0,45],['model',id,0,.5,[.5]]];
 validateSpace(shot);
 assert.throws(()=>validateSpace([shot[0],['model',id,0,1,[2]]]));
});
test('skin, animation, independent instances, morph reset and backwards seeks',async()=>{
 const lib=modelLibrary(),group=new Group(),track=[[['model',id,0,0,[]]]];
 let reads=0;
 for(let i=0;i<2;i++)await lib.load(track,()=>{reads++;return rigFixture()});
 assert.equal(reads,1);
 function draw(slot,time,weights){
  group.clear();lib.draw(group,slot,id,0,time,weights);
  let mesh;group.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
  return mesh;
 }
 const a=draw(0,.75,[.8]),b=draw(1,.4,[]);
 assert.notEqual(a.skeleton,b.skeleton);
 assert.equal(a.skeleton.bones[0].position.x,.75);
 assert.equal(a.morphTargetInfluences[0],.8);
 const again=draw(0,.25,[]);
 assert.equal(again.skeleton.bones[0].position.x,.25);
 assert.equal(again.morphTargetInfluences[0],0);
 lib.dispose();
});
