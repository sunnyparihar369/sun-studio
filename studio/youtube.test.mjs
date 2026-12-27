import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {payload,transfer,chapters,handle} from './publisher.mjs';
import {rank,watch} from './research.mjs';
const draft={title:'A',description:'Test',tags:'a, a, b',language:'hi',category:'27',kids:'no',synthetic:'yes',privacy:'public'};
test('Schedule is private first and requires future time and explicit declarations',()=>{
 assert.throws(()=>payload({...draft,kids:''}));
 assert.throws(()=>payload({...draft,privacy:'schedule',when:'2001-01-01'}));
 const data=payload({...draft,privacy:'schedule',when:new Date(Date.now()+86400000).toISOString()});
 assert.equal(data.status.privacyStatus,'private');assert.ok(data.status.publishAt);
 assert.deepEqual(data.snippet.tags,['a','b']);
 assert.equal(chapters({fps:30,scenes:[{durationSec:5,chapter:'A'}]}),'');
});
test('Upload privately, resume after interruption and do not duplicate the upload',async()=>{
 const record={};let started=0;
 const file='studio/pump.svg',size=fs.statSync(file).size;
 const input={record,file,data:payload(draft),token:'test',commit(){},progress(){}};
 await assert.rejects(transfer({...input,request:async(url,t,method,body)=>{
  if(method==='POST'){started++;assert.equal(body.status.privacyStatus,'private');return new Response(null,{headers:{location:'https://www.googleapis.com/test'}})}
  throw Error('disconnect');
 }}),/disconnect/);
 assert.ok(record.location);
 const request=async(url,t,method,body,extra)=>{
  assert.equal(method,'PUT');
  if(!body.length)return new Response(null,{status:308,headers:{range:'bytes=0-9'}});
  assert.equal(extra['Content-Range'],'bytes 10-'+(size-1)+'/'+size);
  assert.equal(body.length,size-10);return Response.json({id:'upload-id'});
 };
 await transfer({...input,request});await transfer({...input,request});
 assert.equal(record.video,'upload-id');assert.equal(started,1);
});
test('Trend snapshots differentiate public lifetime average from measured change',()=>{
 const now=Date.now(),item={id:'abcdefghijk',snippet:{channelId:'ABC',publishedAt:new Date(now-4*3600000).toISOString(),liveBroadcastContent:'none'},statistics:{viewCount:'5000'},contentDetails:{duration:'PT5M'}};
 const first=rank([item],null,now);assert.equal(first.videos[0].recent,null);assert.equal(first.videos[0].avg,1250);
 const second=rank([item],{time:now-3600000,videos:[{id:item.id,views:4800}]},now);
 assert.equal(second.videos[0].recent,200);
});
test('Gemini only receives a public opening and records observation text',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const input=JSON.parse(options.body).input;
  assert.equal(input[1].processing.end_offset,'30s');
  return Response.json({steps:[{content:[{type:'text',text:'0:02 a receipt'}]}]});
 });
 assert.equal(await watch({seconds:145,id:'abcdefghijk'},{GEMINI_API_KEY:'test'}),'0:02 a receipt');
});
test('Untrusted job paths cannot load publishing data',async()=>{
 await assert.rejects(handle('status',{id:'../'}));
});
