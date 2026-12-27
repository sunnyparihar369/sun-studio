import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discover} from './discovery.mjs';
import {channelLookup,comparison,periodOf,rank,scanRange,scopeKey,trackChannels} from './tracking.mjs';

const day=86400000,now=Date.parse('2026-12-22T09:00:00Z');
const item=(i,t,views,channelId='A')=>({
 id:String(i).padStart(11,'0'),snippet:{channelId,channelTitle:'Money',publishedAt:new Date(t).toISOString(),title:'Video '+i,liveBroadcastContent:'none'},
 statistics:{viewCount:String(views)},contentDetails:{duration:'PT3M'}
});
test('Preset and custom publication windows include both edges and reject missing or inverted dates',()=>{
 const range=scanRange({days:1},now);
 assert.equal(range.from,now-day);
 const custom=scanRange({days:0,from:now-day*75,to:now-day*70},now);
 const videos=rank([item(1,custom.from,80),item(2,custom.to,40),item(3,custom.from-1,10),item(4,custom.to+1,10)],null,now,custom).videos;
 assert.deepEqual(videos.map(v=>v.views),[80,40]);
 assert.throws(()=>periodOf({days:-3}));
 assert.throws(()=>periodOf({days:0,from:now,to:now-1}));
 assert.throws(()=>periodOf({days:0,from:null,to:now}));
 assert.throws(()=>scanRange({days:0,from:now+10,to:now+100},now));
 assert.notEqual(scopeKey({query:'a'}),scopeKey({query:'a',period:{days:1}}));
 assert.notEqual(scopeKey({query:'a'}),scopeKey({query:'a',channels:[{id:'A'}]}));
});
test('A range change discards stale YouTube cursors and sets both requested date filters',async()=>{
 const calls=[],range=scanRange({days:0,from:now-day*40,to:now-day*35},now);
 await discover('business',{time:now,query:'business',discovery:{turn:2,pages:[{q:'business',order:'relevance',time:now,token:'old'}]}},now,async(_,p)=>{calls.push(p);return {}},range);
 assert.equal(calls[0].pageToken,undefined);
 assert.equal(Date.parse(calls[0].publishedAfter),range.from);
 assert.equal(Date.parse(calls[0].publishedBefore),range.to);
});
test('Handles, watchlist URLs and channel IDs are resolved only through the YouTube API',()=>{
 const id='UC'+'1'.repeat(22);
 assert.deepEqual(channelLookup('https://youtube.com/channel/'+id+'/shorts'),{id});
 assert.deepEqual(channelLookup('www.youtube.com/@test-channel/videos?foo=x'),{forHandle:'@test-channel'});
 assert.deepEqual(channelLookup('@वित्त'),{forHandle:'@वित्त'});
 assert.throws(()=>channelLookup('https://fake.example/@channel'));
 assert.throws(()=>channelLookup('https://youtube.com/watch?v=aaa'));
});
test('Outliers exclude self, newer, duplicate, other-channel and dissimilar uploads',()=>{
 const v={id:'v',channelId:'A',seconds:90,date:new Date(now-day*2).toISOString(),views:250};
 const pool=[50,100,150,90000].map((views,i)=>({...v,id:String(i),date:new Date(now-day*3).toISOString(),views}));
 const b=comparison(v,[v,...pool,pool[3],{...v,id:'newer',date:new Date(now).toISOString()},{...pool[0],id:'outside',seconds:500},{...pool[1],id:'other',channelId:'B'}],now);
 assert.deepEqual([b.median,b.multiple,b.label,b.count],[125,2,'Outlier',4]);
 assert.equal(comparison({...v,views:20},pool,now).label,'Below usual');
 assert.equal(comparison({...v,views:125},pool,now).label,'Typical');
 assert.equal(comparison({...v,views:160},pool,now).label,'Above usual');
 assert.equal(comparison({...v,views:0,date:new Date(now-3000).toISOString()},pool,now).label,'Too early');
 assert.equal(comparison(v,pool.slice(1),now),null);
 assert.equal(comparison(v,pool.map(p=>({...p,views:0})),now),null);
});
test('Watchlist keeps recent uploads on repeat scans, using older pages only for baselines and isolating channel errors',async()=>{
 const range=scanRange({days:1},now),items=[item(1,now-2000,400),item(2,now-5000,0),...[80,100,110,120,140].map((views,i)=>item(i+3,now-day*(i+2),views))];
 const request=async(endpoint,p)=>{
  if(endpoint==='channels')return {items:p.id==='bad'?[]:[{id:'A',contentDetails:{relatedPlaylists:{uploads:'PL'}}}]};
  if(endpoint==='playlistItems')return {items:(p.pageToken?items.slice(2):items.slice(0,2)).map(v=>({contentDetails:{videoId:v.id,videoPublishedAt:v.snippet.publishedAt}})),nextPageToken:p.pageToken?undefined:'next'};
  return {items};
 };
 const list=[{id:'bad',name:'Missing'},{id:'A',name:'Money'}];
 const report=await trackChannels(list,range,now,request);
 const next=await trackChannels(list,range,now,request,report);
 assert.ok(next.channels[0].error);
 const videos=next.channels[1].videos;
 assert.equal(videos.length,2);
 assert.equal(videos[0].baseline.label,'Outlier');
 assert.equal(videos[1].baseline.label,'Too early');
});
