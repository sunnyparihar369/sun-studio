import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as T from 'three';
import {gunzipSync} from 'node:zlib';
import {ideas,prepareSeries,seriesQueue} from './series.mjs';
import {motionScan,continuity} from './motion-tools.mjs';
import {autoSettings} from './flow.mjs';
import {makeStage} from '../src/stage.mjs';
import {validateSpace} from '../src/spatial.mjs';
import {compileMotion} from './creative.mjs';
import {revise} from './revisions.mjs';
const config={kind:'short',format:'9x16',quality:2160,duration:15,style:'original',voice:'tts-123',guide:'Same host',source:'one\ntwo'};
test('series parse quoted CSV and plain topics without swallowing commas',()=>{
 assert.deepEqual(ideas('topic,hook\r\n"Clouds, rain","Say ""hello"""\r\n"Ocean\nmotion",Waves'),
  [{brief:'Clouds, rain',hook:'Say "hello"'},{brief:'Ocean\nmotion',hook:'Waves'}]);
 assert.equal(ideas('One, two\nFlowers')[0].brief,'One, two');
 assert.throws(()=>prepareSeries({...config,source:'Duplicate\nduplicate'}));
 assert.throws(()=>prepareSeries({...config,source:'topic,hook\n"open'}));
 const rows=Array.from({length:30},(_,i)=>'Brief '+i);
 assert.equal(prepareSeries({...config,source:rows.join('\n')}).rows.length,30);
});
test('hand edits compile inside the worker and update only the requested scene',async()=>{
 const code="circle(60+t*330,120,40,'#fff')";
 const scene={id:'s1',durationSec:1,art:{background:'#000000'},motionCode:{code:'before',frames:30}};
 const e={id:'test',fps:30,scenes:[scene],format:'16x9',animation:'creative'};
 const result=await revise(e,{scene:0},{scope:1,role:'Director',action:'manual',changes:[
  {kind:'sourceCode',value:code,scene:1}]},{});
 const motion=result.episode.scenes[0].motionCode;
 assert.equal(motion.code,code);assert.match(motion.hash,/^[a-f0-9]{64}$/);
 assert.equal(motion.analysis.samples.length,12);
});
test('the queue recovers completed exports and retains no API key or publish setting',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sunny-series-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'queue.json');
 const open=()=>seriesQueue(file,(p,data)=>fs.writeFileSync(p,JSON.stringify(data)));
 const q=open();
 q.create({...config,key:'SECRET',destinations:['youtube'],cost:1});
 assert.throws(()=>q.create(config));
 assert.equal(q.status().estimate,2);
 assert.doesNotMatch(fs.readFileSync(file,'utf8'),/SECRET|youtube/);
 q.next([]).start('run1');
 const restart=open(),next=restart.next([{id:'run1',movie:'1.mp4'}]);
 assert.match(next.body.brief,/two.*\n.*Same host/);
 assert.equal(next.body.voice,config.voice);
 assert.equal(next.body.action,'build');
 restart.replaceVoice('tts-replacement');
 assert.equal(open().next([]).body.voice,'tts-replacement');
 next.start('run2');next.finish('run2',{agentRequests:4});
 assert.equal(open().next([]),null);
 restart.clear();assert.equal(open().status(),null);
});
test('Autopilot accepts a saved TTS profile without a Sarvam account',()=>{
 const start=voiceProfiles=>autoSettings({...config,action:'autopilot',startOne:true,channelId:'x',privacy:'private',kids:'no',synthetic:'yes'},
  {id:'x'},{agentReady:true,sarvam:false,voiceProfiles});
 assert.throws(()=>start([]));
 assert.equal(start([{id:config.voice}]).voice,config.voice);
});
test('manual recording replaces the previous voice and its obsolete timing',async()=>{
 const scene={id:'a',durationSec:3,narration:'hello',audioFile:'a.wav',voiceOffset:1,captions:[{}]};
 const recording=async()=>({audioFile:'record.wav',voiceSeconds:1.25,durationSec:1.4});
 const result=await revise({id:'e',fps:30,scenes:[scene]},{scene:0},
  {scope:1,role:'Director',action:'manual',changes:[{kind:'recording',value:'new',scene:1}]},{recording});
 assert.equal(result.episode.scenes[0].audioFile,'record.wav');
 assert.equal(scene.voiceOffset,undefined);assert.equal(scene.captions,undefined);
});
test('review includes fast action, long holds, boundaries and a compact cast description',()=>{
 const scan=motionScan();
 for(let i=0;i<120;i++)scan.add(i,[['box',i<63?0:6]],i!==0&&i!==63);
 const report=scan.report(120,30);
 assert.equal(report.samples.length,12);
 for(const n of [0,63,119])assert.ok(report.samples.includes(n));
 assert.equal(report.longestHoldFrames,62);
 const cast=[{hair:'#fff'}];
 const memory=continuity({scenes:[{motionCode:{cast,code:'unneeded source'}}]},1);
 assert.deepEqual(memory,{cast});
});
test('seek checks reject programs carrying mutable values from other frames',async()=>{
 await assert.rejects(compileMotion({frames:30,fps:30,background:'#000000',format:'9x16',
  code:"globalThis.counter=(globalThis.counter||0)+1;circle(10*globalThis.counter,60,20,'#fff')"}),/Shared state/);
});
test('repeated geometry uses a single instanced draw and resets on seek',()=>{
 const stage=makeStage(),scene=new T.Scene(),camera=new T.PerspectiveCamera();
 scene.add(stage.root);
 for(const count of [30,12,30]){
  const ops=Array.from({length:count},(_,i)=>['shape','box',i,0,0,1,1,1,'#ffdd00',0,0,0,0]);
  stage.update(scene,camera,ops,0,[],'#ffffff');
  assert.equal(stage.root.children.find(x=>x.isInstancedMesh).count,count);
 }
 stage.dispose();
});
for(const name of ['duel','race','ocean'])test(name+' is a complete code-only 3D track',()=>{
 const e=JSON.parse(fs.readFileSync('episodes/studio-'+name+'.json','utf8')),s=e.scenes[0];
 assert.equal(s.motionCode.spatial,true);
 assert.ok(!s.motionCode.assets);
 const frames=JSON.parse(gunzipSync(fs.readFileSync('public/motion/'+s.motionCode.hash+'.json.gz')));
 assert.equal(frames.length,e.fps*s.durationSec);
 for(const frame of frames)validateSpace(frame);
});
