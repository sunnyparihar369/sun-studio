import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishingFormat,customThumbnail,frameTime,sceneFrame} from './publish-format.mjs';
import {base,seo,reelDraft} from './publisher.mjs';
import {refreshChannels} from './channel.mjs';

const episode={format:'9x16',kind:'long',fps:30,title:'The first drop',scenes:Array.from({length:5},(_,i)=>({
 durationSec:13,chapter:'Part '+i,narration:'How far can the water travel?',art:{title:'Drop'}
}))};
const probe=(width,height,duration)=>({streams:[{width,height}],format:{duration:String(duration)}});
test('the exported file overrides script pacing, requested ratio and estimated runtime',()=>{
 const actual=(w,h,t)=>publishingFormat(episode,'9x16',probe(w,h,t));
 assert.equal(actual(1080,1920,65).youtube,'YouTube Short');
 assert.ok(actual(1080,1080,180).short);
 assert.equal(actual(1080,1920,180.001).short,false);
 assert.equal(actual(1920,1080,30).short,false);
 assert.ok(!actual(1080,1920,901).reel);
 assert.equal(publishingFormat({...episode,kind:'short',format:'16x9'}).short,false);
});
test('Shorts skip custom thumbnail requests even for a legacy draft',()=>{
 const short=publishingFormat(episode),long=publishingFormat(episode,'16x9');
 assert.equal(customThumbnail(short,{cover:'old.jpg'}),false);
 assert.equal(customThumbnail(short,{skipCover:false}),false);
 assert.equal(customThumbnail(long,{skipCover:true}),false);
 assert.equal(customThumbnail(long,{}),true);
 assert.equal(sceneFrame(episode,1,short),585);
 assert.equal(frameTime(585,short.fps),'00:19.500');
 assert.equal(frameTime(short.frameCount-1,short.fps),'01:04.967');
});
test('Shorts have short-form instructions and no generated chapters',async()=>{
 const long=publishingFormat(episode,'16x9');
 assert.ok(!base(episode).description.includes('00:00'));
 assert.ok(base(episode,long).description.includes('00:00'));
 const result=await seo(episode,async(schema,prompt)=>{
  assert.match(prompt,/Package a YouTube Short/);
  assert.equal(schema.properties.labels.maxItems,0);
  return {titles:Array.from({length:10},(_,i)=>'Where is drop '+i+'?'),queries:['water','sun','drop'],
   tags:['Water'],labels:[],description:'Where will the first drop land?',headline:'First drop'};
 });
 assert.equal(result.analysis.chapters,0);
 assert.equal(result.analysis.format,'YouTube Short');
 assert.ok(!result.description.includes('00:00'));
});
test('simultaneous channel lookups share a request and offline errors remain nonfatal',async()=>{
 let count=0;
 const refresh=()=>refreshChannels([{channel:{id:'fixture'}}],async()=>{count++;throw Error('offline')});
 await Promise.all([refresh(),refresh()]);await refresh();
 assert.equal(count,1);
});
test('manual Reel caption is independent of a YouTube package',async()=>{
 const caption=await reelDraft(episode,async(schema,prompt)=>{
  assert.deepEqual(schema.required,['caption']);
  assert.match(prompt,/Instagram Reel caption/);
  assert.match(prompt,/No chapters/);
  return {caption:'  Follow the water.  '};
 });
 assert.equal(caption,'Follow the water.');
 await assert.rejects(reelDraft(episode,async()=>({caption:''})),/caption/);
});
