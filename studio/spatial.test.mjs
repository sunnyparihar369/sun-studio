import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {solveLimb} from '../src/actor.mjs';
import {mouthAt,validateSpace,visemes} from '../src/spatial.mjs';
import {makeStage} from '../src/stage.mjs';
import {trimCues,syncSpeech} from './lips.mjs';
import {animateShot,compileMotion,retimeMotion} from './creative.mjs';
import {specification} from './spec.mjs';
import {autoSettings} from './flow.mjs';

const camera=['camera',0,1.4,4,0,1,0,38];
const actor=['actor',{leftHand:[.37,1.42,.36],speak:true,shirt:'#348',skin:'#bd6e48'}];
const close=(v,w)=>assert.ok(Math.abs(v-w)<.00001,v+' vs '+w);

test('Joint solver preserves both segment lengths and limits unreachable targets',()=>{
 for(const v of [[0,1,0],[3,0,0],[0,0,0],[.13,.16,.39]]){
  const goal=new T.Vector3(...v);
  const {joint,end}=solveLimb(goal,new T.Vector3(0,1,0),.277,.265);
  close(joint.length(),.277);close(joint.distanceTo(end),.265);
  assert.ok(end.length()<=.542);
  if(v[0]===.13)close(goal.distanceTo(end),0);
 }
});

test('Poses use actual joint transforms, grounded feet and deterministic seeking',()=>{
 const stage=makeStage(),scene=new T.Scene(),cam=new T.PerspectiveCamera();
 scene.add(stage.root);
 const pose=(sec,p)=>stage.update(scene,cam,[camera,['actor',p]],sec,[],'#123456');
 const at=name=>stage.root.getObjectByName(name).getWorldPosition(new T.Vector3());
 pose(0,actor[1]);
 close(at('leftPalm').distanceTo(new T.Vector3(...actor[1].leftHand)),0);
 close(at('rightAnkle').y,.097);
 const initial=at('rightAnkle');
 pose(.4,{stride:1,walk:.7,tilt:.2});
 assert.ok(at('rightAnkle').distanceTo(initial)>.1);
 pose(0,actor[1]);close(at('rightAnkle').distanceTo(initial),0);
 assert.ok(stage.root.getObjectByName('jaw').isBone);
 stage.dispose();
});

test('A pointing index follows its target when the torso turns',()=>{
 const stage=makeStage(),scene=new T.Scene(),cam=new T.PerspectiveCamera();
 const target=new T.Vector3(.42,1.5,.33);
 scene.add(stage.root);
 stage.update(scene,cam,[camera,['actor',{twist:.25,rightHand:[-.1,1.44,.41],rightPoint:target.toArray()}]],1,[],'#123456');
 const palm=stage.root.getObjectByName('rightPalm');
 const hand=palm.getWorldPosition(new T.Vector3());
 const finger=new T.Vector3(0,-1,0).applyQuaternion(palm.getWorldQuaternion(new T.Quaternion()));
 close(finger.dot(target.sub(hand).normalize()),1);
 stage.dispose();
});

test('3D data boundary enforces camera, actor schema, speaker limits and geometry bounds',()=>{
 validateSpace([camera,actor,['mesh',[0,0,0,1,2,0,1,0,0],'#ae4']]);
 for(const ops of [[actor],[camera,actor,actor],[camera,['actor',{unknown:'bad'}]],[camera,['actor',{leftHand:[1,2,Infinity]}]],[camera,actor,['end']],[camera,['mesh',[1,2],'#fff']],[camera,['shape','sphere',0,0,0,1,1,1,'url(x)',0,0,0,0]]])assert.throws(()=>validateSpace(ops));
});

test('Mouth shapes follow speech boundaries, voice offset, silence, and mute',async()=>{
 const cues=trimCues([{start:0,end:.5,value:'A'},{start:.5,end:1,value:'D'},{start:1,end:1.2,value:'F'}],.4,.74);
 close(cues[0].start,0);close(cues[2].end,.74);
 assert.deepEqual(mouthAt(cues,.4),visemes.D);
 assert.deepEqual(mouthAt(cues,.67),visemes.F);
 assert.deepEqual(mouthAt(cues,.8),visemes.X);
 assert.ok(mouthAt(cues,.1)[1]<visemes.D[1]);
 assert.throws(()=>trimCues([{start:1,end:0,value:'D'}],0,2));
 const scene={lipSync:{cues}};await syncSpeech(scene);assert.equal(scene.lipSync,undefined);
 await assert.rejects(syncSpeech({audioFile:'audio/../x.wav'}));
});

test('Autopilot preserves speaker preference and the worker enforces host and off-screen modes',async()=>{
 const options={kind:'short',format:'9x16',animation:'spatial',speechMode:'host',action:'autopilot',startOne:true,channelId:'a',voice:'svc-a',privacy:'private',kids:'no',synthetic:'yes'};
 const spec=autoSettings(options,{id:'a'},{codex:true,sarvam:true});
 assert.equal(spec.speechMode,'host');assert.equal(spec.animation,'spatial');
 assert.throws(()=>specification({...options,speechMode:'unknown'}));
 const params={fps:30,frames:15,format:'9x16',spatial:true,background:'#112233'};
 await assert.rejects(compileMotion({...params,speechMode:'host',code:'camera(0,1,4,0,1,0);actor({})'}),/speak:true/);
 await assert.rejects(compileMotion({...params,speechMode:'off',code:'camera(0,1,4,0,1,0);actor({speak:true})'}),/speak:true/);
});

test('A 3D scene uses its own coding prompt and matching jaw track after a mute',async()=>{
 const s={durationSec:1,narration:'A coin',chapter:'Savings'};
 const e={animation:'spatial',speechMode:'host',scenes:[s],format:'9x16',fps:60};
 const inputs=[];
 const compile=async input=>{inputs.push(input);return {hash:'f'.repeat(64),frames:input.frames,spatial:true,speakers:true}};
 const ask=async(schema,prompt)=>{
  if(schema.properties.pass)return {pass:true,feedback:'Clear'};
  assert.match(prompt,/leftHand/);assert.match(prompt,/speak:true/);
  return {code:'camera(0,1,4,0,1,0);actor({speak:true})',title:'Test',beat:'Shows coin',focus:'Coin'};
 };
 await animateShot({e,index:0,style:'original',guide:'',art:{background:'#123456'},ask,compile});
 assert.equal(inputs[0].spatial,true);
 s.lipSync={file:'audio/a.wav',offset:0,duration:1,cues:[{value:'B',start:0,end:1}]};
 await retimeMotion(e,compile);
 assert.equal(inputs.length,2);assert.deepEqual(inputs[1].cues,[]);
});
