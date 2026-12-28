import { studioSetting } from './environment.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {inventory,guide,hooks,retention,pacing,edits,boundaries} from './skills.mjs';
import {compareUploads} from './research.mjs';
import {seo} from './publisher.mjs';
import {workbench} from './workbench.mjs';

const extras=studioSetting('TEST_EXTRAS')==='1';
if(!extras)process.env.PAISA_SKILLS_DIR='out/no-optional-skills';
const episode={fps:30,title:'A sample',scenes:Array.from({length:8},(_,i)=>({durationSec:6,chapter:'Scene '+i,narration:'Sample cost '+(i+1)}))};
test('All local guides load, script formulas are available, file names are allowlisted',{skip:!extras},()=>{
 const all=inventory();
 assert.equal(all.length,11);
 for(const {name,ready} of all){
  assert.ok(ready,name);
  const context=guide(name.slice(3));
  assert.ok(context.includes('## '));
  assert.ok(!context.includes('## The gate'));
 }
 assert.match(guide('script'),/The Statistic/);
 assert.throws(()=>guide('../other'));
});
test('Opening ratings preserve Hinglish, Devanagari, and paired options',async()=>{
 const choices=['Example','आप ₹50 कहाँ लगाओगे?','Why are you losing ₹50 every day?','What is your cost?','A new question?'];
 const scores=await hooks(choices);
 assert.deepEqual(scores.map(x=>x.hook).sort(),choices.sort());
 if(inventory().find(v=>v.name==='yt-script').ready)assert.ok(scores.every(s=>Number.isFinite(s.verdict)&&s.verdict<=scores[0].verdict));
 else assert.ok(scores.every(s=>s.verdict===null));
});
test('A channel needs four comparable videos for a median, excluding duplicates and long videos',async()=>{
 const owners=[{channelId:'A',id:'a',views:300,title:'Winner',seconds:40},{channelId:'B',id:'b',views:200,seconds:40}];
 for(const v of owners)v.date='2026-12-20T00:00:00Z';
 const items=['a','c','d','e','f','g','g'];
 const api=async endpoint=>({
  channels:[{id:'A',contentDetails:{relatedPlaylists:{uploads:'PL'}}}],
  playlistItems:items.map(videoId=>({contentDetails:{videoId}})),
  videos:items.map(id=>({id,contentDetails:{duration:id==='f'?'PT20M':'PT45S'},statistics:{viewCount:'100'},snippet:{channelId:'A',title:id,publishedAt:'2026-12-01T00:00:00Z',liveBroadcastContent:'none'}}))
 })[endpoint];
 assert.equal(await compareUploads(owners,api),1);
 assert.equal(owners[0].baseline.count,4);
 assert.equal(owners[0].baseline.multiple,3);
 assert.equal(owners[1].baseline,undefined);
});
test('Chapter placement, thumbnail scoring and query check run in Publisher',async()=>{
 const copy=await seo(episode,async (schema,prompt)=>{
  if(extras){assert.match(prompt,/yt-package/);assert.match(prompt,/yt-seo/);assert.match(prompt,/yt-chapters/);}
  assert.match(prompt,/Draft ten distinct/);
  const n=schema.properties.labels.minItems;
  assert.ok(n>=3);
  return {titles:Array.from({length:10},(_,i)=>'Costs of '+i+' coffees?'),headline:'Hidden fees',description:'Your coffee\nEvery day\nLast line',queries:['coffee','every day','last line'],tags:['sample'],labels:Array(n).fill('How costs change')};
 });
 assert.equal(copy.options.length,3);assert.equal(copy.analysis.scores.length,10);
 assert.deepEqual(copy.analysis.checks.map(x=>x.matched),[true,true,false]);
 assert.match(copy.description,/00:00 How costs change/);
 assert.deepEqual(await boundaries({...episode,scenes:episode.scenes.slice(0,4)}),[]);
});
test('Timing checks require real timestamps and detect measured gaps',{skip:!extras},async()=>{
 assert.equal(await pacing(episode),null);
 const result=await edits('1\n00:00:00,000 --> 00:00:01,000\nHello\n\n2\n00:00:02,000 --> 00:00:03,000\nWorld');
 assert.equal(result.cuts[0].kind,'DEAD');
 assert.ok(result.removed>0);
});
test('Short videos with a seconds axis are aligned to the correct scene',{skip:!extras},async()=>{
 const rows=Array.from({length:9},(_,i)=>[i*6,i<4?100:64].join(',')).join('\n');
 const data=await retention(episode,rows,'seconds');
 assert.equal(data.cliffs[0].at_seconds,18);
 assert.match(Object.values(data.said)[0],/Sample cost/);
 assert.throws(()=>retention(episode,'bad','seconds'),/8 increasing/);
});
test('Draft tools use the intended guide, reject missing data and cannot publish',async()=>{
 for(const op of ['plan','comment']){
  const result=await workbench({op,input:'Sample input'},[],async (_,prompt)=>{if(extras)assert.ok(prompt.includes('yt-'+op));assert.match(prompt,/Sample input/);return {text:'draft'}});
  assert.equal(result.text,'draft');
  await assert.rejects(workbench({op},[]));
 }
 await assert.rejects(workbench({op:'publish'},[]));
});
