import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,dimensions,shotCount,specification,verifyMovie,timeScript} from './spec.mjs';
import {scriptPlan,attachShot} from './film.mjs';
import {autoSettings,applyVisuals} from './flow.mjs';

test('Shorts and long-form have separate duration budgets and validate export dimensions',()=>{
 const full=specification(defaults('long'));
 assert.equal(shotCount(full),20);
 assert.equal(shotCount(defaults('short')),12);
 for(const quality of [480,720,1080,2160])for(const fps of [30,60])for(const kind of ['long','short']){
  const spec=specification({...defaults(kind),quality,fps}),[width,height]=dimensions(spec);
  assert.equal(Math.min(width,height),quality);
  assert.equal(height>width,kind==='short');
  const info={format:{duration:5},streams:[{codec_type:'video',width,height,avg_frame_rate:fps+'/1'}]};
  const e={...spec,scenes:[{durationSec:5}]};
  verifyMovie(e,spec.format,info);
  assert.throws(()=>verifyMovie(e,spec.format,{...info,streams:[{...info.streams[0],avg_frame_rate:'24/1'}]}));
 }
 for(const v of [{duration:0},{duration:1801},{quality:900},{fps:24},{kind:'short',duration:181}]){
  assert.throws(()=>specification({...full,...v}));
 }
});
test('Autopilot preserves user-selected camera format, length, style, fps and quality',()=>{
 const settings=autoSettings({...defaults('short'),duration:27,style:'hd-2d',fps:60,quality:720,action:'autopilot',startOne:true,channelId:'x',privacy:'private',kids:'no',synthetic:'yes',voice:'svc-test'},{id:'x'},{codex:true,sarvam:true});
 assert.deepEqual([settings.kind,settings.duration,settings.format,settings.style,settings.fps,settings.quality],['short',27,'9x16','hd-2d',60,720]);
});
test('Long scripts keep their story across batches and sum to the selected frame budget',async()=>{
 const spec=specification({...defaults('long'),fps:60,duration:609});
 const stages=[];
 const result=await scriptPlan(spec,'Tea','Hook','',async(prompt,count,part)=>{
  stages.push(count);
  if(part)assert.match(prompt,/Story arc/);
  return {title:'Test',treatment:'Story arc',scenes:Array.from({length:count},(_,i)=>({narration:'Tea '.repeat(5+i).trim()}))};
 },()=>{});
 assert.equal(stages.length,9);assert.equal(result.scenes[0].narration,'Tea Tea Tea Tea Tea');
 timeScript({...spec,scenes:result.scenes});
 assert.equal(result.scenes.reduce((n,s)=>n+Math.round(s.durationSec*60),0),609*60);
 assert.ok(result.scenes.every(s=>s.durationSec>=1));
});
test('2.5D storyboard changes persist, reject unknown cameras and keep layers separate for other styles',()=>{
 const shot={set:'market',action:'lift',light:'night',camera:'orbit',motion:'pan',svg:'cup',title:'Test',focus:'Item',beat:'Lift',backdrop:'sky',foreground:'counter'};
 const build=style=>attachShot({},shot,1,style,{},v=>v);
 const s=build('hd-2d'),e={scenes:[s]};
 assert.equal(s.film.backdrop,'');
 const label={...shot,camera:'close'};
 applyVisuals(e,{labels:[label]});
 assert.equal(e.scenes[0].film.camera,'close');
 assert.throws(()=>applyVisuals(e,{labels:[{...label,camera:'unknown'}]}));
 const flat=build('pixel-rpg');
 assert.equal(flat.film.backdrop,'sky');assert.equal(flat.film.foreground,'counter');
});
