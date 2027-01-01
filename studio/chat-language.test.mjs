import assert from 'node:assert/strict';
import test from 'node:test';
import {cast} from './cast.mjs';
import {productionTeam,productionRoles} from './production-team.mjs';
import {conversation} from './live.mjs';
import {revise} from './revisions.mjs';

function fixture(){
 const episode={title:'Pehli boond',fps:30,duration:5,scenes:[
  {chapter:'Nal',narration:'Paani kab aayega?',speechText:'पानी कब आएगा?',durationSec:5}
 ]};
 return {id:'example',status:'running',mode:'manual',episode,agents:productionTeam()};
}

// Inspect exactly what the provider sees, without generating any media.
function checkTurn(schema,prompt,message){
 assert.match(schema.properties.reply.description,/language and writing system of the latest user message/);
 assert.doesNotMatch(prompt,/in a Hinglish video revision session/);
 const [context,turn]=prompt.split('\nLatest user message (JSON string):\n');
 assert.match(context,/Paani kab aayega/);
 assert.equal(JSON.parse(turn.split('\n')[0]),message);
 assert.match(turn,/Ignore the language of the project and earlier turns/);
 return context;
}

test('Live agents use the current message even after a change of language',async()=>{
 const job=fixture();
 const turns=[
  ['Kya ho raha hai?','Pehla shot ban raha hai.'],
  ['generate visuals','Use Give direction to request a change.'],
  ['दृश्य कब बनेगा?','पहला दृश्य बन रहा है।'],
  ['¿Qué significa “पानी कब आएगा?”','Significa “¿Cuándo llegará el agua?”'],
  ['متى ينتهي المشهد؟','المشهد قيد العمل.']
 ];
 let current;
 const chat=conversation(job,null,async(schema,prompt)=>{
  checkTurn(schema,prompt,current[0]);
  return {reply:current[1]};
 });
 for(const role of ['Creative Animator','Director',...productionRoles]){
  for(current of turns){
   const answer=await chat.question({id:job.id,role,message:current[0]});
   assert.equal(answer.status,'answered');
   assert.equal(answer.reply,current[1]);
  }
 }
});

test('A live script edit can explain a change in French while preserving Hindi speech',async()=>{
 const job=fixture(),message='Raccourcis la première phrase.',reply='La première phrase est plus courte.';
 const chat=conversation(job,null,async(schema,prompt)=>{
  assert.match(checkTurn(schema,prompt,message),/Roman Hinglish captions and matching Hindi-script speech/);
  return {reply,direction:'',lines:[{shot:1,caption:'Kab?',spoken:'कब?'}]};
 });
 const turn=chat.direction({id:job.id,role:'Script editor',message});
 await chat.edit(job.episode,null,'',false);
 assert.equal(turn.reply,reply);
 assert.equal(job.episode.scenes[0].speechText,'कब?');
});

test('All editor roles isolate the latest message from project text and thread history',async()=>{
 const message='Explain the timing.\nUse “जल्दी करो” as an example.';
 const thread=['¿Por qué?','Por el ritmo.'];
 for(const {role} of cast){
  const {episode}=fixture();
  const result=await revise(episode,{},{action:'chat',role,message,thread},{
   ask:async(schema,prompt)=>{
    assert.match(checkTurn(schema,prompt,message),/Por el ritmo/);
    return {reply:'The shot lasts five seconds.',changes:[]};
   }
  });
  assert.equal(result.reply,'The shot lasts five seconds.');
 }
});

test('An animation receipt keeps the shot description separate from the chat reply',()=>{
 const job=fixture(),chat=conversation(job,null);
 chat.stage('animation',1);
 const turn=chat.direction({id:job.id,role:'Creative Animator',message:'धीमा करो'});
 chat.visualNotes();
 assert.equal(turn.reply,undefined);
 chat.completeVisual({film:{beat:'Close-up of a tap'}});
 assert.equal(turn.status,'applied');
 assert.equal(turn.reply,'✓ #1');
 assert.equal(turn.beat,'Close-up of a tap');
});
