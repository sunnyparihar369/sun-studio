import {shotCount} from './spec.mjs';
const str={type:'string'};
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});

export function draftSchema(count,part=0){
 return object({...(part?{}:{title:str,treatment:str,alternatives:{type:'array',minItems:4,maxItems:4,items:object({caption:str,spoken:str})}}),
  scenes:{type:'array',minItems:count,maxItems:count,items:object({chapter:str,title:str,focus:str,narration:str,speechText:str})}});
}

export const wordCount=text=>text.trim().split(/\s+/u).filter(Boolean).length;
export const spokenWords=scenes=>scenes.reduce((n,s)=>n+wordCount(s.speechText||s.narration),0);
export function budget(spec,rate=3.4){
 const shots=shotCount(spec),seconds=spec.duration;
 const words=Math.round((seconds-shots*.30)*rate);
 const margin=Math.max(2,Math.round(words*.085));
 return {shots,seconds,words,min:words-margin,max:words+margin,rate,
  opening:Math.max(1,Math.round(Math.min(4,seconds*.2)*rate)),
  payoffFrom:Math.max(2,Math.ceil(shots*.77))};
}

export async function direct(spec,brief,hook,ask,style){
 const short=spec.kind==='short';
 const proposal=await ask(object({question:str,answer:str,evidence:str,arc:str,visual:str}),
  style+' You are the story director. Decide the ending BEFORE writing. Return a single answerable viewer question, its concrete answer, the supplied evidence or explicitly fictional assumptions, a concise chronological arc with shot ranges, and the recurring object or calculation the viewer should see change. Each field under 450 characters. Match the topic to the time available. '+
  'If a real statistic is missing, narrow the promise to a defensible mechanism or worked illustration on the same subject. Do not promise that statistic, guess, ask the audience to verify it or present fiction as a real event. Do not use popularity as evidence. '+
  (short?'Follow one person in one situation through one choice, consequence and payoff.':'Build connected chapters with interim answers, a stress test of the example and a conclusion returning to the opening.')+
  ' For very short runtimes collapse to a question and its direct answer. Use Roman Hinglish. Source data: '+JSON.stringify({spec,shots:shotCount(spec),brief,suggestedHook:hook}));
 for(const v of ['question','answer','evidence','arc','visual'])if(!proposal[v]?.trim())throw Error('Director needs a complete, supported story before scripting.');
 return proposal;
}

export function localIssues(e,limit){
 const problems=[],n=spokenWords(e.scenes);
 if(n<limit.min||n>limit.max)problems.push('Hindi speech contains '+n+' words. Aim for '+limit.words+' ('+limit.min+'–'+limit.max+').');
 const first=e.scenes[0];
 if(wordCount(first.speechText)>limit.opening+2)problems.push('Shorten the opening to '+limit.opening+' words or fewer.');
 for(const [i,s] of e.scenes.entries()){
  const speech=s.speechText?.trim()||'',caption=s.narration?.trim()||'';
  if(!caption||!/[\u0900-\u097f]/.test(speech)||/[\d०-९]/.test(speech))
   problems.push('Shot '+(i+1)+' needs a caption and matching Hindi speech with numbers written out.');
  const a=wordCount(caption),b=wordCount(speech);
  if(Math.max(a,b)>Math.min(a,b)*1.8+3)problems.push('Check the caption against speech in shot '+(i+1)+'.');
  if(i&&speech===e.scenes[i-1].speechText.trim())problems.push('Repeated line in shot '+(i+1)+'.');
 }
 const end=e.scenes.at(-1);
 if(/[?？]["'”’\s]*$/u.test(end.speechText)||/[?？]["'”’\s]*$/u.test(end.narration))problems.push('End with the answer, not another question.');
 return problems;
}

export async function reviewStory(e,limit,brief,ask,style){
 const issues=localIssues(e,limit);
 if(issues.length)return {ok:false,reason:issues.slice(0,6).join(' ')};
 const lines=e.scenes.map(({narration,speechText},i)=>[i+1,narration,speechText]);
 const verdict=await ask(object({answered:{type:'boolean'},connected:{type:'boolean'},grounded:{type:'boolean'},
  matched:{type:'boolean'},natural:{type:'boolean'},payoffShot:{type:'integer'},reason:str}),
  style+' Independent editor. Listen mentally to the Hindi speech as a continuous piece without images. Evaluate the actual lines, never give credit for the intention in the plan. answered requires title AND hook answered explicitly by the end. Identify the numbered payoff shot in the final stretch (0 if missing). connected requires causal transitions, no random fact list, no new unresolved topic, no filler or duplicated hook. grounded requires correct arithmetic, clear assumptions, no unsupported real figures or verification instructions. matched requires each Roman caption and Hindi line to say the same thing with the same numbers. natural requires fluent Hindi conversation and a satisfying ending. The studio measures actual audio separately. Judge the flow of words, do not impose a generic speaking speed. Explain failures with precise rewrite directions or summarise the actual payoff in one short sentence. '+JSON.stringify({brief,story:e.story,kind:e.kind,seconds:e.duration,title:e.title,lines}));
 const ok=['answered','connected','grounded','matched','natural'].every(k=>verdict[k]===true)
  &&Number.isInteger(verdict.payoffShot)&&verdict.payoffShot>=Math.max(2,Math.floor(e.scenes.length*.65))&&verdict.payoffShot<=lines.length;
 return {...verdict,ok,reason:ok?verdict.reason:'Director review · '+verdict.reason};
}

export function verifyStoryCut(e){
 if(!e.story)return;
 if(!e.storyReview?.ok)throw Error('Story review is incomplete.');
 const frames=e.scenes.reduce((sum,s)=>sum+Math.max(15,Math.round(s.durationSec*e.fps)),0);
 if(frames!==Math.round(e.duration*e.fps))throw Error('The timeline differs from the selected '+e.duration+' seconds.');
 for(const s of e.scenes)if(s.audioFile&&(!s.voiceSeconds||s.voiceSeconds-(s.voiceOffset||0) > Math.round(s.durationSec*e.fps)/e.fps+1e-7))
  throw Error('Voice take does not fit '+s.chapter+'. No speech was trimmed.');
}
