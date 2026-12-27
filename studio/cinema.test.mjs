import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {validateFrame,takeAssets} from '../src/motion.mjs';
import {compileMotion} from './creative.mjs';

test('new motion programs cannot insert image-backed takes, including delayed ones',async()=>{
 const input={background:'#183143',fps:30,frames:30,format:'9x16'};
 for(const code of ["take('duel',t);","if(t>.8)put('take','race',t);circle(20+t*200,40,30,'#fff')"]){
   await assert.rejects(compileMotion({...input,code}),/take/i);
 }
});
test('cinema rejects a missing name, bad times or layers in the wrong order',()=>{
 for(const cmds of [[['take','missing',0]],[['take','race',1.1]],[['take','tide',-1]],[['take','tide',.5],['take','duel',0]]]){
   assert.throws(()=>validateFrame(cmds));
 }
});
test('discover every dependency across all frames',()=>{
 const track=[[['take','race',0]],[['take','tide',.85]],[['take','race',1]]];
 assert.deepEqual(takeAssets(track),['circuit','ocean','track']);
 assert.deepEqual(takeAssets([[['rect',0,0,1,1,0,'#aaa']]]),[]);
});

import {sequence} from '../src/cinema/sheets.mjs';
test('sequential artwork has an exact end frame, holds and focus',()=>{
 const sheet={id:'heron',asset:'wings',title:'Heron',rows:1,columns:2,cues:[[0,8],[1,7,.7]]};
 const seq=sequence(sheet);
 const seen=[],g={images:{wings:{width:400,height:200}},W:200,H:200,c:{drawImage:(_,x)=>seen.push(x)}};
 for(const t of [0,7/30,8/30,.5])seq.draw(g,t);
 assert.deepEqual(seen,[0,0,200,200]);
 assert.throws(()=>sequence({...sheet,cues:[[2,1]]}));
 assert.throws(()=>sequence({...sheet,cues:[[0,0]]}));
});
