import test from 'node:test';
import assert from 'node:assert/strict';
import {budget,direct,localIssues,reviewStory,verifyStoryCut} from './story.mjs';
import {scriptPlan} from './film.mjs';
import {timeScript} from './spec.mjs';
const short={kind:'short',duration:60,format:'9x16',fps:60};
const sample=()=>({...short,title:'Kitna bacha?',story:{answer:'Das lakh.'},scenes:Array.from({length:16},(_,i)=>({
 narration:'ghar ki keemat '.repeat(4),speechText:'घर की कीमत '.repeat(3)+'इतनी ही '+(i%2?'है।':'थी।')
}))});
test('One Short in one request. An overlong research hook cannot overwrite the caption alone',async()=>{
 const input=sample(),calls=[];
 const result=await scriptPlan(short,'Example','Wrong long suggestion','',async(prompt,n)=>{
  calls.push(n);assert.match(prompt,/Wrong long suggestion/);return input;
 },()=>{},{story:input.story});
 assert.deepEqual(calls,[16]);assert.equal(result.scenes[0].narration,input.scenes[0].narration);
 assert.equal(budget(short).words,188);
});
test('Long form keeps the answer and remaining spoken word target in every batch',async()=>{
 const spec={...short,kind:'long',format:'16x9',duration:120},calls=[];
 await scriptPlan(spec,'Example','','',async(prompt,count)=>{
  assert.match(prompt,/Final answer/);calls.push(count);
  return {title:'Example',treatment:'Two chapters',scenes:Array.from({length:count},()=>({speechText:'एक '.repeat(20)}))};
 },()=>{},{story:{answer:'Final answer'}});
 assert.deepEqual(calls,[12,8]);
});
test('Reject the previous failure modes before recording',async()=>{
 const e=sample(),limit=budget(e);
 assert.deepEqual(localIssues(e,limit),[]);
 e.scenes[0].narration='words '.repeat(30);
 e.scenes.at(-1).speechText='फिर क्या होगा?';
 const review=await reviewStory(e,limit,'',()=>assert.fail('No model needed'),'');
 assert.match(review.reason,/caption against speech/);assert.match(review.reason,/End with the answer/);
 e.scenes.forEach(s=>s.speechText='छोटी बात है।');
 assert.match(localIssues(e,limit).join(' '),/Aim for/);
});
test('The actual hook, speech and title must pass a separate editorial check',async()=>{
 const e=sample(),limit=budget(e);
 const pass={answered:true,connected:true,grounded:true,matched:true,natural:true,payoffShot:15,reason:'Example'};
 for(const field of ['answered','connected','grounded','matched','natural','payoffShot','none']){
  const result=await reviewStory(e,limit,'source',async(schema,prompt)=>{
   assert.match(prompt,/Kitna bacha/);assert.match(prompt,/घर की कीमत/);return {...pass,[field]:false};
  },'');
  assert.equal(result.ok,field==='none');
 }
 await assert.rejects(direct(e,'','',async()=>({question:'Why?'}),''),/complete/);
});
test('Target and all complete spoken takes are enforced at both frame rates',()=>{
 for(const fps of [30,60]){
  const e={...sample(),fps,storyReview:{ok:true}};
  timeScript(e);verifyStoryCut(e);
  e.scenes[0].durationSec-=1/fps;assert.throws(()=>verifyStoryCut(e),/timeline/);
  timeScript(e);Object.assign(e.scenes.at(-1),{audioFile:'ending.wav',voiceSeconds:6});
  assert.throws(()=>verifyStoryCut(e),/Voice take/);
 }
});
