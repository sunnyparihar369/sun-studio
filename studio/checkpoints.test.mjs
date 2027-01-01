import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {checkpoints,pausedProduction,snapshot} from './checkpoints.mjs';
import {sequencePlanner} from './shot-direction.mjs';

const art={direction:'Keep the evening light.',background:'#114455',ink:'#FFFFFF',accent:'#FA5555'};
const settings={style:'original',guide:'Moonlight',topic:'Tea in winter',art};
const plan={genre:'general',movement:'physical',moment:.5,word:-1,subject:'Cup',setup:'Pour',action:'Tilt',outcome:'Steam',camera:'Close',light:'Warm',detail:'Glaze',continuity:'Right'};
function setup(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sun-checkpoint-'));
 const id=randomUUID(),dir=path.join(root,id);
 const put=(name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value));
 fs.mkdirSync(dir);
 fs.mkdirSync(path.join(root,'audio'));
 fs.mkdirSync(path.join(root,'motion'));
 const e={id,animation:'creative',story:{question:'What?'},storyReview:{ok:true},duration:6,format:'9x16',fps:30,
  title:'Winter',artDirection:art.direction,voiceFit:{fits:true},scenes:[]};
 for(let i=0;i<3;i++){
  const s={id:'s'+i,durationSec:2,narration:'Tea',audioFile:'audio/'+i+'.wav',voiceSeconds:1};
  fs.writeFileSync(path.join(root,s.audioFile),'audio');
  if(i!==2){
   const hash=String(i).repeat(64);
   Object.assign(s,{style:'original',film:{beat:'Step '+i},art,motionCode:{format:'9x16',frames:60,hash,inspection:{hash}}});
   fs.writeFileSync(path.join(root,'motion',hash+'.json.gz'),'motion');
  }
  e.scenes.push(s);
 }
 put('agent-1.txt',art);
 put('skills.json',{});
 put('live.json',{topic:settings.topic});
 put('storyboard.json',e);
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 return {id,e,put,store:checkpoints(root,root)};
}

test('Earlier storyboard-only productions reopen paused with the same timing, audio and reviewed shots',t=>{
 const {id,e,put,store}=setup(t);
 const [r]=store.list();
 assert.equal(r.completed,2);assert.equal(r.voiced,3);assert.equal(r.issue,'');
 const saved=store.open(id);
 assert.equal(saved.topic,settings.topic);
 const job=pausedProduction(saved);
 assert.equal(job.status,'paused');
 assert.equal(job.mode,'manual');
 assert.deepEqual(job.episode,e);
 assert.equal(job.agents.find(a=>a.name==='Voice artist').state,'done');
 put('result.json',{id});
 assert.deepEqual(store.list(),[]);
 assert.throws(()=>store.open(id),/no longer paused/);
 assert.throws(()=>store.open('../'+id),/Select/);
});
test('New checkpoints preserve the approved guide without storing provider or delivery options',t=>{
 const {id,e,put,store}=setup(t);
 const board=snapshot(e,{...settings,voice:'private',destinations:['channel']});
 assert.equal(board.checkpoint.voice,undefined);
 assert.equal(board.checkpoint.destinations,undefined);
 put('storyboard.json',board);
 const saved=store.open(id);
 assert.equal(saved.guide,settings.guide);
 assert.deepEqual(saved.episode,e);
 for(const scene of e.scenes){delete scene.motionCode;delete scene.art;delete scene.film}
 put('storyboard.json',snapshot(e,settings));
 assert.equal(store.open(id).meta.completed,0);
});
test('Missing assets block resume and incomplete or corrupt runs remain separate',t=>{
 const {id,e,put,store}=setup(t);
 e.scenes[0].motionCode.hash='f'.repeat(64);
 put('storyboard.json',e);
 assert.match(store.open(id).meta.issue,/shot 1/);
 e.scenes[0].audioFile='audio/gone.wav';
 put('storyboard.json',e);
 assert.match(store.open(id).meta.issue,/narration/);
 put('storyboard.json',{id:'wrong'});
 assert.match(store.list()[0].issue,/Cannot load/);
});
test('The first unfinished shot uses its original plan, while new direction starts a fresh plan',async()=>{
 const e={title:'Tea',scenes:Array.from({length:8},(_,i)=>({id:'shot-'+i,narration:'Tea',durationSec:2}))};
 const plans=e.scenes.map((_,i)=>({...plan,subject:'Cup '+i}));
 const saved={start:0,plans,direction:'Sunrise'};
 let requested=0,updated;
 const next=sequencePlanner({saved,save:value=>{updated=value}});
 const params={e,index:4,direction:'Sunrise',style:'original',art,progress:()=>{}};
 const ask=async()=>{requested++;return {shots:[plan,plan,plan]}};
 assert.equal((await next(params,ask)).subject,'Cup 4');
 assert.equal(requested,0);
 await next({...params,index:5,direction:'Sunset'},ask);
 assert.equal(requested,1);
 assert.equal(updated.start,5);
 assert.equal(updated.plans.length,3);
});
