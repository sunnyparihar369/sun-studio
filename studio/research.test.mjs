import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pitch,report,selectSources,researchStyle,checkSettings,startPitches,save,configure} from './research.mjs';
import {discover,shortlist} from './discovery.mjs';
import {scopeKey} from './tracking.mjs';
import {choosePitch} from './flow.mjs';

process.env.PAISA_SKILLS_DIR='out/no-optional-skills';
const time=Date.now(),channelId='channel';
const videos=['The deepest well','An island in the clouds','How far can a frog jump?'].map((title,i)=>({
 id:'sample0000'+i,channelId,channel:'Curiosity',title,views:5000,seconds:34,tracked:true,
 baseline:{label:i<2?'Outlier':'Typical',multiple:[6,3,1][i],median:1000,count:6}
}));
const channels=[{id:channelId,name:'Curiosity'}],tracking={time,channels:[{...channels[0],videos}]};
const request={time,channelId},style={slug:'film',name:'Paper theatre',notes:'Layered paper silhouettes'};
const settings={query:'space, science fiction, animation, mysteries',mode:'inspired',language:'English',style,channels};
const draft=(i=0)=>({id:videos[i].id,subject:['Moon','Comet','Asteroid'][i],angle:'What happens without gravity?',
 hook:['Can the Moon keep a footprint?','Could a comet lose its tail?','Could you jump off an asteroid?'][i],
 verify:'Check the physics',reason:'A constrained experiment',pattern:'Unexpected change in scale',visual:'Open on cut paper'});
const verdict={accepted:[1,0],rejected:[]};
const writer=async schema=>schema.properties.ideas?{ideas:[draft(),draft(1)],skipped:[]}:verdict;

test('five distinct search terms are used without an imposed location or language',async()=>{
 const calls=[];
 await discover('one,two, three, four, five',null,time,async(_,params)=>{calls.push(params);return {}});
 assert.deepEqual(calls.map(p=>p.q),['one','two','three','four','five']);
 assert(calls.every(p=>!p.regionCode&&!p.relevanceLanguage));
 assert.throws(()=>checkSettings({...settings,query:'one,two,three,four,five,six'}));
 assert.throws(()=>checkSettings({...settings,mode:'whatever'}));
 assert.throws(()=>checkSettings({...settings,language:'not configured'}));
 assert.throws(()=>checkSettings({...settings,query:', ,'}));
});

test('watchlist can contribute several outliers, even after a scan with zero pitches',()=>{
 const history=[{top:videos.map(v=>v.id),channels:[channelId],pitches:[]}];
 const list=shortlist(videos,[new Set(history[0].top)],history,20,3);
 assert.equal(list.finalists.length,3);
 assert.equal(list.newChannels,0);
 assert.deepEqual(selectSources(request,null,tracking,settings).videos,videos.slice(0,2));
 assert.deepEqual(selectSources({...request,videoId:videos[2].id},null,tracking,settings).videos,[videos[2]]);
 assert.throws(()=>selectSources({...request,time:time-1},null,tracking,settings));
 assert.throws(()=>selectSources({...request,videoId:'made-up'},null,tracking,settings));
 assert.throws(()=>selectSources(request,null,tracking,{channels:[]}));
 assert.throws(()=>selectSources(request,null,tracking,settings,time+30*86400000));
 const report={time,videos,top:[videos[1].id]};
 assert.deepEqual(selectSources({time},report,null,settings).videos,[videos[1]]);
 assert.throws(()=>selectSources({time,videoId:videos[2].id},report,null,settings));
});

test('style comes from the catalogue and the scan scope includes creative settings',()=>{
 const map=new Map([[style.slug,style]]);
 assert.deepEqual(researchStyle(style.slug,map,()=>style.notes),style);
 assert.throws(()=>researchStyle('../arbitrary',map,()=>assert.fail()));
 for(const change of [{style:{slug:'other'}},{language:'Hindi'},{mode:'source'}])
  assert.notEqual(scopeKey(settings),scopeKey({...settings,...change}));
});

test('original premises can change subject, share a channel and carry their style into review',async()=>{
 const diagnostics={};
 const result=await pitch(settings.query,videos,[],async(schema,prompt)=>{
  assert.match(prompt,/Layered paper silhouettes/);
  assert.doesNotMatch(prompt,/Indian business|who keeps the money|economic question/);
  return writer(schema);
 },null,{...settings,diagnostics});
 assert.deepEqual(result.map(x=>x.subject),['Comet','Moon']);
 assert.deepEqual(result.map(x=>x.ids[0]),[videos[1].id,videos[0].id]);
 assert.equal(result[0].visual,draft().visual);
 assert.deepEqual(diagnostics,{drafted:2,reviewed:2,accepted:2,rejections:[]});
 const plan=await choosePitch({ideas:result,videos},[],['film'],async(_,prompt)=>{
  assert.doesNotMatch(prompt,/Indian business|who keeps the money/);
  return {index:0,reason:'A good fit',style:'film'};
 },{duration:45,kind:'short'});
 assert.ok(plan.brief.includes(draft().visual));
});

test('source mismatches, missing visual evidence, copies and reviewer vetoes have explicit reasons',async()=>{
 const diagnostics={};
 const ideas=[{...draft(),id:'absent'},{...draft(),visual:''},{...draft(),hook:videos[0].title},draft()];
 const decide=async schema=>schema.properties.ideas?{ideas}:{accepted:[],rejected:[{index:0,reason:'Premise contradicts the opening.'}]};
 const result=await pitch('space',videos,[],decide,null,{...settings,diagnostics});
 assert.equal(result.length,0);
 assert.equal(diagnostics.reviewed,1);
 assert.equal(diagnostics.rejections.length,4);
 assert.match(diagnostics.rejections.at(-1).reason,/contradicts/);
 const strict={};
 assert.deepEqual(await pitch('space',videos,[],writer,null,{mode:'source',diagnostics:strict}),[]);
 assert.equal(strict.reviewed,0);
 assert.match(strict.rejections[0].reason,/source title/);
});

test('cached pitching does not rescan, replace the full report, or lose earlier picks on failure',async t=>{
 const home=process.cwd(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'sun-research-'));
 t.after(()=>{process.chdir(home);fs.rmSync(dir,{recursive:true,force:true})});
 process.chdir(dir);
 save('out/research/settings.json',{...settings,inspect:true});
 save('out/research/competitors.json',tracking);
 const scan={time,version:2,query:settings.query,top:[],ideas:[],videos:[]};
 save('out/research/report.json',scan);
 configure({...settings,inspect:true});
 const pending=startPitches(request,writer);
 assert.throws(()=>startPitches(request,writer),/Wait/);
 await pending;
 assert.equal(report().manual.ideas.length,2);
 assert.deepEqual(JSON.parse(fs.readFileSync('out/research/report.json')),scan);
 await startPitches(request,async()=>({ideas:[],skipped:[{id:videos[0].id,reason:'Already proposed.'}]}));
 assert.equal(report().manual.diagnostics.rejections[0].reason,'Already proposed.');
 assert.equal(report().manual.ideas.length,2);
 await startPitches(request,async()=>{throw Error('Provider offline')});
 assert.match(report().manual.warning,/Provider offline/);
 assert.equal(report().manual.ideas.length,2);
 assert.equal(report().work,'');
});
