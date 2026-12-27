import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {animateShot,compileMotion,retimeMotion} from './creative.mjs';
import {revise} from './revisions.mjs';
import {applyVisuals,autoSettings} from './flow.mjs';
import {specification} from './spec.mjs';
import {validateFrame} from '../src/motion.mjs';

const art={background:'#123456',accent:'#fbc125',ink:'#ffffff'};
const code="gradient(0,0,W,H,'#263049','#46506c');push(120+t*280,H/2,t*PI);rect(-60,-60,120,120,'#fbd452',12);pop();";
const params={background:art.background,format:'9x16',frames:30,fps:30,code};
const draft={title:'Test shot',beat:'Yellow square rolls forward',focus:'Forward',code};
const episode=()=>({title:'Story',...params,animation:'creative',scenes:[{id:'a',chapter:'Chapter',durationSec:1,narration:'A rolling square'}]});
const hash='f'.repeat(64);
const mockCompile=async({frames})=>({hash,frames,changed:5});
test('Generated code is isolated and validated, including later frames',async()=>{
 const data=await compileMotion(params);
 assert.equal(data.frames,30);assert.ok(data.changed>1);
 const file='public/motion/'+data.hash;
 const track=JSON.parse(gunzipSync(readFileSync(file+'.json.gz')));
 assert.equal(track.length,30);assert.notDeepEqual(track[0],track.at(-1));
 assert.equal(readFileSync(file+'.png').toString('ascii',1,4),'PNG');
 for(const bad of ['process.env','fetch("foo")','while(true){}',"circle(20,20,5,'url(bad)')","rect(10,10,200,200,'#fff')",code+"if(t>.91)throw Error('late error')"]){
  await assert.rejects(compileMotion({...params,code:bad}));
 }
 assert.throws(()=>validateFrame([['push',0,0,0,1,1,1]]));
 assert.throws(()=>validateFrame([['unknown',0]]));
 assert.throws(()=>validateFrame([['oval',0,NaN,20,30,'#bbb']]));
});
test('Compilation and image feedback trigger bounded rewrites with source and reason',async()=>{
 const e=episode(),calls=[];
 const replies=[{...draft,code:'broken'},draft,{pass:false,feedback:'Fix clipped edge'},draft,{pass:true,feedback:'Clear'}];
 await animateShot({e,index:0,style:'original',guide:'',art,compile:async input=>{
  if(input.code==='broken')throw Error('bad syntax');
  return mockCompile(input);
 },ask:async(_,prompt,image)=>{calls.push({prompt,image});return replies.shift()}});
 assert.match(calls[1].prompt,/bad syntax/);assert.match(calls[3].prompt,/Fix clipped edge/);
 assert.match(calls[2].image,/\.png$/);assert.equal(calls[3].image,calls[2].image);
 assert.equal(e.scenes[0].motionCode.attempt,3);
 applyVisuals(e,{labels:[{title:'New title',focus:'X'}]});
 assert.equal(e.scenes[0].motionCode.code,code);
 e.scenes[0].durationSec=2;await retimeMotion(e,mockCompile);
 assert.equal(e.scenes[0].motionCode.frames,60);
});
test('A failed visual pass never commits an unapproved scene',async()=>{
 const e=episode();let count=0;
 await assert.rejects(animateShot({e,index:0,style:'original',guide:'',art,compile:mockCompile,
  ask:async(schema,prompt,image)=>{count++;if(schema.properties.pass)assert.ok(image);return schema.properties.pass?{pass:false,feedback:'blank'}:draft}}),/failed visual review/);
 assert.equal(count,6);assert.equal(e.scenes[0].motionCode,undefined);
});
test('Creative Animator chat rewrites only the selected program and preserves narration',async()=>{
 const e=episode();
 e.scenes.push({...e.scenes[0],id:'b',locked:true});
 const old=structuredClone(e.scenes[1]);
 await revise(e,{}, {role:'Creative Animator',action:'chat',message:'Rotate it',scope:1},{
  ask:async()=>({reply:'Preview',changes:[{kind:'redraw',scene:1,value:'Rotate it',extra:''}]}),
  styleGuide:()=>'',style:'original',programShot:async p=>{
   assert.equal(p.direction,'Rotate it');
   await animateShot({...p,compile:mockCompile,ask:async(_,prompt,img)=>img?{pass:true}:draft});
  }});
 assert.equal(e.scenes[0].motionCode.code,code);assert.deepEqual(e.scenes[1],old);
 assert.equal(e.scenes[0].narration,'A rolling square');
});
test('Animation mode survives autopilot and rejects invalid choices',()=>{
 const data={action:'autopilot',startOne:true,channelId:'id',voice:'svc-123',format:'16x9',privacy:'private',kids:'no',synthetic:'yes',animation:'creative'};
 assert.equal(autoSettings(data,{id:'id'},{codex:true,sarvam:true}).animation,'creative');
 assert.throws(()=>specification({...data,animation:'oops'}));
});
