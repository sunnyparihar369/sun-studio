import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {animateShot,compileMotion} from './creative.mjs';
import {applyRepairs,shotParts} from './shot-reuse.mjs';
import {readTokens,usageFor,withUsage} from './agent-usage.mjs';
import {askAgent} from './providers.mjs';
import {validateFrame} from '../src/motion.mjs';
import {sequencePlanner} from './shot-direction.mjs';

function temp(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sun-usage-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
const art={background:'#123456',ink:'#ffffff',accent:'#feac31',direction:'Ocean palette'};
const code="gradient(0,0,W,H,'#101f38','#17488c');circle(70+300*t,H/2,45,'#feac31');studioLabel('Water',.5,.18);";
const draft={beat:'The droplet moves right.',title:'Water',focus:'Drop',code:code+'/*'+'x'.repeat(850)+'*/'};
const params=()=>({index:0,style:'original',guide:'Ocean',art,e:{title:'Cycle',artDirection:art.direction,fps:30,format:'9x16',animation:'creative',
 scenes:[{id:'s1',durationSec:1,narration:'A drop.'}]}});
const compiled=async input=>({hash:'b'.repeat(64),frames:input.frames});
const patch={edits:[{find:'300*t',replace:'250*t'}],code:''};
const fail={pass:false,feedback:'Move the ending left.'};

test('2D labels are present in the compiled frame track and checked before paid review',async()=>{
 const input={frames:30,fps:30,format:'9x16',background:art.background,code};
 const result=await compileMotion(input);
 assert.equal(result.analysis.readcheck.labels,1);
 assert.equal(result.analysis.readcheck.frames,30);
 await assert.rejects(compileMotion({...input,code:code+"if(t>.9)studioLabel('Cloud',.5,.18);"}),/Overlapping labels/);
 await assert.rejects(compileMotion({...input,code:code.replace('.18','.98')}),/Label/);
 assert.throws(()=>validateFrame([['label','A',.4,.4,20,'#eee','#ffffff']]),/contrasting/);
});
test('small fixes preserve the program, recompile and require fresh visual approval',async()=>{
 const p=params(),calls=[],checks=[],responses=[draft,fail,patch,{pass:true}];
 await animateShot({...p,compile:async input=>{checks.push(input.code);return compiled(input)},ask:async(schema,prompt,image)=>{
  calls.push({schema,prompt,image});return responses.shift();
 }});
 assert.match(calls[0].prompt,/studioLabel/);
 assert.equal(calls[0].prompt.split(art.direction).length,2);
 assert.ok(calls[2].schema.properties.edits);
 assert.equal(calls[2].image,calls[1].image);
 assert.match(calls[2].prompt,/ending left/);
 assert.equal(calls[2].prompt.split(draft.code).length,2);
 assert.deepEqual(checks,[draft.code,draft.code.replace('300*t','250*t')]);
 assert.equal(p.e.scenes[0].motionCode.code,checks[1]);
 assert.equal(calls.length,4);
});
test('ambiguous edits fail closed and use the remaining full repair slot',async()=>{
 assert.throws(()=>applyRepairs('a+a',[{find:'a',replace:'b'}]),/exactly once/);
 assert.throws(()=>applyRepairs('abcd',[{find:'ab',replace:'c'},{find:'bc',replace:'e'}]),/Overlapping/);
 const p=params(),calls=[],responses=[draft,fail,{edits:[{find:'x',replace:'z'}],code:''},draft,{pass:true}];
 await animateShot({...p,compile:compiled,ask:async(schema,prompt)=>{calls.push({schema,prompt});return responses.shift()}});
 assert.ok(calls[3].schema.properties.beat);
 assert.match(calls[3].prompt,/exactly once/);
 assert.equal(p.e.scenes[0].motionCode.attempt,3);
});
test('drawing helpers come from reviewed matching shots and cannot depend on outer variables',()=>{
 const fn="function wheelRim(x,y){circle(x,y,40,'#111');circle(x,y,36,'#ccc');circle(x,y,25,'#444');circle(x,y,10,'#555');circle(x,y,6,'#999');}";
 const m={hash:'ok',inspection:{hash:'ok'},code:fn+'const offset=2;'+fn.replace('wheelRim','bad').replace('40','offset')};
 const e={scenes:[{motionCode:m}]},parts=shotParts(e,1,false);
 assert.deepEqual(parts.sources,[fn]);
 assert.equal(parts.expand('// @use wheelRim'),fn);
 assert.throws(()=>parts.expand('// @use bad'));
 assert.equal(shotParts(e,1,true).hint,'');
 m.hash='changed';assert.equal(shotParts(e,1,false).hint,'');
});
test('interrupted reviews preserve the matching draft only and still compile on restore',async t=>{
 const cache={provider:{id:'codex',model:'primary'},dir:temp(t)};
 const p=params();let writes=0,checks=0,reviews=0;
 const run=(direction,stop)=>animateShot({...p,direction,cache,compile:async input=>{checks++;return compiled(input)},ask:async schema=>{
  if(schema.properties.code){writes++;return draft}
  reviews++;if(stop)throw Error('quota');return {pass:true};
 }});
 await assert.rejects(run('A',true),/quota/);
 await assert.rejects(run('B',true),/quota/);
 assert.equal(p.e.scenes[0].motionCode,undefined);
 await run('B',false);
 assert.deepEqual([writes,checks,reviews],[2,3,3]);
 assert.deepEqual(fs.readdirSync(cache.dir),[]);
});
test('an interrupted repair resumes using the previous rejection and the same frames',async t=>{
 const cache={provider:{id:'codex'},dir:temp(t)},p=params();
 let writes=0,reviews=0,repairs=0;
 const run=()=>animateShot({...p,cache,ask:async(schema,prompt,image)=>{
  if(schema.properties.edits){
   assert.ok(fs.existsSync(image));assert.match(prompt,/ending left/);
   if(!repairs++)throw Error('quota');
   return patch;
  }
  if(schema.properties.code){writes++;return draft}
  return reviews++?{pass:true}:fail;
 }});
 await assert.rejects(run(),/quota/);await run();
 assert.deepEqual([writes,reviews,repairs],[1,2,2]);
});
test('retrying the same shot does not order a second plan',async()=>{
 const planner=sequencePlanner(),p=params();let calls=0;
 const ask=async()=>{calls++;return {shots:[{genre:'racing',movement:'physical',setup:'A flying drop',action:'Move right',outcome:'Stop on cue',
  subject:'Water droplet',light:'Blue sky',camera:'Track right',detail:'Surface tension',continuity:'Exit right',word:-1,moment:.5}]}};
 await planner({...p,progress:()=>{}},ask);await planner({...p,progress:()=>{}},ask);
 assert.equal(calls,1);
});
test('provider counters include cached inputs once and missing counts stay unknown',()=>{
 const expected={input:84,cached:25,output:15};
 assert.deepEqual(readTokens('codex',JSON.stringify({type:'turn.completed',usage:{input_tokens:84,cached_input_tokens:25,output_tokens:15}})),expected);
 assert.deepEqual(readTokens('claude',JSON.stringify({type:'result',usage:{input_tokens:55,cache_read_input_tokens:25,cache_creation_input_tokens:4,output_tokens:15}})),expected);
 assert.deepEqual(readTokens('opencode',JSON.stringify({type:'step_finish',part:{tokens:{input:55,cache:{read:25,write:4},output:10,reasoning:5}}})),expected);
 assert.equal(readTokens('codex','{}'),null);
});
test('utility routing stays text-only and concurrent usage is attributed without storing content',async t=>{
 const dir=temp(t),jobId=randomUUID(),runner=path.join(dir,'mock.mjs'),prior=process.env.PAISA_CODEX_PATH;
 fs.writeFileSync(runner,[
  "import fs from 'node:fs';fs.readFileSync(0);",
  "const model=process.argv[process.argv.indexOf('--model')+1];",
  "console.log(JSON.stringify({type:'turn.completed',usage:{input_tokens:30,cached_input_tokens:12,output_tokens:5}}));",
  "if(model==='fail')process.exit(1);fs.writeFileSync('answer.json',JSON.stringify({model}));"
 ].join('\n'));
 process.env.PAISA_CODEX_PATH=runner;
 t.after(()=>{if(prior===undefined)delete process.env.PAISA_CODEX_PATH;else process.env.PAISA_CODEX_PATH=prior});
 await withUsage({testStorage:dir,jobId},async()=>{
  const request=(agent,light,image,model='main')=>withUsage({agent,light},()=>askAgent({type:'object'},'private material',{image,config:{id:'codex',model,utilityModel:'small'}}));
  const results=await Promise.all([request('Director',true),request('Creative Animator',false),request('Animation review',true,runner)]);
  assert.deepEqual(results.map(r=>r.model),['small','main','main']);
  await assert.rejects(request('Director',false,undefined,'fail'),/finish/);
  const {all,project}=usageFor(jobId);
  assert.deepEqual(all,project);assert.equal(all.length,4);
  assert.equal(all.find(r=>r.failed)?.input,30);
  assert.equal(all.find(r=>r.model==='small').agent,'Director');
  assert.ok(!JSON.stringify(all).includes('private material'));
  assert.equal(usageFor('../').project,undefined);
 });
});
