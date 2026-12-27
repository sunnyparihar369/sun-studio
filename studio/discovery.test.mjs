import test from 'node:test';
import assert from 'node:assert/strict';
import {discover,grounded,memory,shortlist,approved} from './discovery.mjs';
import {rank,pitch} from './research.mjs';

const time=Date.now(),day=86400000;
const source={id:'one',channelId:'A',title:'Zudio का ₹299 Trap: टी-शर्ट पर मुनाफा कैसे?'};
const draft={id:'one',subject:'Zudio',angle:'₹299 ki T-shirt ka hisaab',hook:'Zudio itni sasti T-shirt kaise bechta hai?',reason:'Pricing question',verify:'Check costs'};
const prior={time,top:['one'],videos:[source],ideas:[{topic:'Chips packet',ids:['one']}]};
test('Search rotates per topic, deduplicates overlapping hits, batches at 50 and pages on the next cycle',async()=>{
 const calls=[],batches=[];
 const request=async(endpoint,p)=>{
  if(endpoint==='videos'){batches.push(p.id.split(',').length);return {items:[]}}
  calls.push(p);
  return {nextPageToken:p.q,items:Array.from({length:50},(_,i)=>({id:{videoId:i?i+p.q:'shared'}}))};
 };
 let prev;
 for(let i=0;i<4;i++){
  const query='a,b,c';
  const {discovery}=await discover(query,prev,time+i*1000,request);
  prev={time:time+i*1000,query,discovery};
 }
 assert.deepEqual(batches.slice(0,3),[50,50,48]);
 assert.deepEqual(calls.filter(c=>c.q==='a').map(c=>c.order),['relevance','viewCount','date','relevance']);
 assert.equal(calls[9].pageToken,'a');
 assert.equal(calls[9].publishedAfter,calls[0].publishedAfter);
 assert.equal(calls[10].pageToken,'b');
 const next=await discover('a,b,c',prev,time+day+5000,request);
 assert.equal(next.discovery.orders[0],'viewCount');
 assert.equal(calls[12].pageToken,undefined);
});
test('Bad page token retries only the affected search, changed searches start fresh',async()=>{
 const prev={query:'a',time,discovery:{turn:2,pages:[{time,q:'a',order:'relevance',token:'bad'}]}};
 const requests=[];
 const request=async(_,p)=>{requests.push(p);if(p.pageToken)throw Error('invalidPageToken');return {}};
 await discover('a',prev,time+1,request);
 await discover('b',prev,time+1,request);
 assert.deepEqual(requests.map(v=>v.pageToken),['bad',undefined,undefined]);
});
test('Legacy reports seed history. Skip channels recently pitched, previously shown videos and duplicate titles',()=>{
 const history=memory({...prior,top:['one','two'],videos:[source,{id:'two',channelId:'B'}]},time+100);
 const videos=[source,...['A','B','B','C','D','D','E','F'].map((channelId,i)=>({channelId,id:i===1?'two':String(i),title:i===6?'3':String(i)}))];
 const groups=[new Set(videos.slice(0,-1).map(v=>v.id)),new Set(['7'])];
 const result=shortlist(videos,groups,history);
 assert.deepEqual(result.finalists.map(v=>v.id),['3','7','4','2']);
 assert.equal(result.newChannels,3);
 assert.deepEqual(memory(prior,time+15*day),[]);
 assert.deepEqual(shortlist([source],[new Set(['one'])],history).finalists,[]);
});
test('Ignore incomplete videos rather than failing the scan',()=>{
 const snippet={publishedAt:new Date(time-day).toISOString(),channelId:'A',liveBroadcastContent:'none'};
 assert.deepEqual(rank([{id:'abcdefghijk',snippet,statistics:{viewCount:50},contentDetails:{}},{}],null,time).videos,[]);
});
test('Require a specific subject from the actual source title, not a price or an invented product',()=>{
 const options=['₹299','Chips','Zud','टी-शर्ट','Zudio'].map(subject=>({...draft,subject}));
 const picks=grounded([...options,{...draft,id:'absent'}],[source],[]);
 assert.deepEqual(picks.map(x=>x.subject),['टी-शर्ट','Zudio']);
 assert.equal(approved(picks,[1,0,1,99],[source]).length,1);
 assert.equal(grounded([draft],[source],memory(prior,time+10)).length,0);
});
test('Only independently accepted proposals reach a brief, even when the misleading angle copies the brand',async()=>{
 let calls=0;
 const decide=async(_,prompt)=>{
  if(++calls===1)return {ideas:[{...draft,angle:'Chips packet ka profit'},draft]};
  assert.ok(prompt.includes(source.title)&&prompt.includes('Chips packet ka profit'));
  assert.ok(prompt.includes('Opening shows Zudio'));
  return {accepted:[1,1]};
 };
 let watched=0;
 const ideas=await pitch('business',[{...source}],[],decide,async v=>{
  watched++;assert.equal(v.id,source.id);return 'Opening shows Zudio';
 });
 assert.equal(watched,1);
 assert.equal(calls,2);
 assert.deepEqual(ideas.map(i=>i.topic),['Zudio — '+draft.angle]);
 assert.deepEqual(ideas[0].ids,['one']);
});
