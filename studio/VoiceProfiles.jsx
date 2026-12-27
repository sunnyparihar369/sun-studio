import React,{useState} from 'react';
import {Mic2,Plus,Trash2} from 'lucide-react';

const services={
 compatible:{label:'OpenAI-compatible · local or hosted',url:'http://127.0.0.1:8880/v1/audio/speech',model:'kokoro',voice:'af_heart'},
 elevenlabs:{label:'ElevenLabs',model:'eleven_multilingual_v2'},
 openai:{label:'OpenAI · Speech API',voice:'alloy'},
 google:{label:'Google Cloud Text-to-Speech',language:'en-US',voice:'en-US-Neural2-F'},
 sarvam:{label:'Sarvam · preset or saved voice',language:'hi-IN',voice:'shubh',model:'bulbul:v3'},
 custom:{label:'Custom HTTP · JSON request',header:'Authorization',bearer:true,body:JSON.stringify({text:'{{text}}',voice:'{{voice}}',model:'{{model}}'},null,2)}
};
const fresh=kind=>({kind,...services[kind]});
export function VoiceProfiles({api,config,voices,list,voice,select,busy}){
 const [form,set]=useState(null),[error,warn]=useState(''),[working,wait]=useState(false);
 const [text,edit]=useState('Welcome to Sunny Studio. Let’s tell a story.'),[preview,play]=useState(null);
 const current=voices.find(v=>v.id===voice);
 const field=k=>({value:form[k]??'',onChange:e=>set({...form,[k]:e.target.value})});
 const lock=busy||working;
 async function action(op){
  wait(true);warn('');play(null);
  try{
   if(op==='reload'){list(await api('/voices',{}));return}
   const result=await api('/voice-profile',op==='create'?{op,...form}:{op,id:voice,text});
   if(op==='preview'){play({id:voice,url:result.url});return}
   list([...result.voices,...voices.filter(v=>!v.profile)]);
   select(result.id||'');set(null);
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 return <section aria-label="Voiceover settings" aria-busy={working}>
 <label>Narration<select disabled={lock} value={voice} onChange={e=>{select(e.target.value);play(null);warn('')}}>
 <option value="">No new narration</option>
 {voices.map(v=><option key={v.id} value={v.id}>{v.name}{v.session?' · session':''}</option>)}
 </select></label>
 <div className="row">
 <button className="outline" disabled={lock} aria-expanded={!!form} onClick={()=>{set(form?null:fresh('compatible'));warn('')}}><Plus/>{form?'Close setup':'Add voice service'}</button>
 {config.sarvam&&<button disabled={lock} onClick={()=>action('reload')}>Load Sarvam voices</button>}
 {current?.profile&&<button aria-label="Remove voice profile" disabled={lock} onClick={()=>{if(window.confirm('Remove this voice and its saved key? Existing audio is kept.'))action('remove')}}><Trash2/></button>}
 </div>
 {form&&<fieldset disabled={lock} style={{minWidth:0,border:0,padding:0,display:'grid',gap:10,margin:'14px 0'}}>
 <label>Service<select aria-label="Service" value={form.kind} onChange={e=>set(fresh(e.target.value))}>{Object.entries(services).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
 <label>Profile name<input placeholder="Documentary narrator" {...field('name')}/></label>
 {['compatible','custom'].includes(form.kind)&&<label>Full speech URL<input type="url" {...field('url')} placeholder="https://example.com/speech"/></label>}
 <label>API key {['compatible','custom'].includes(form.kind)&&'· optional'}<input autoComplete="new-password" type="password" {...field('key')}/></label>
 {form.kind!=='google'&&<label>Model ID {form.kind==='custom'&&'· optional'}<input {...field('model')}/></label>}
 <label>Voice name or ID {form.kind==='custom'&&'· optional'}<input {...field('voice')}/></label>
 {['google','sarvam','custom'].includes(form.kind)&&<label>Language code<input {...field('language')}/></label>}
 {form.kind==='custom'&&<>
 <label>Key header<input {...field('header')}/></label>
 <label className="permit"><input type="checkbox" checked={form.bearer} onChange={e=>set({...form,bearer:e.target.checked})}/> Prefix key with Bearer</label>
 <label>JSON request<textarea spellCheck={false} {...field('body')}/></label>
 <p>{'Use {{text}}, {{model}}, {{voice}} and {{language}} inside strings. Keep credentials in the API key field.'}</p>
 <label>Base64 audio field · leave blank for binary audio<input placeholder="data.audio" {...field('response')}/></label>
 </>}
 {config.persistVoices?<label className="permit"><input type="checkbox" checked={!!form.session} onChange={e=>set({...form,session:e.target.checked})}/> Session only · otherwise encrypted for this Windows account</label>:<p>Profiles last until the studio server stops.</p>}
 <p>Only use a trusted service. It receives your spoken text and key when you generate speech.</p>
 <button className="outline" disabled={!form.name?.trim()} onClick={()=>action('create')}>Save and select voice</button>
 </fieldset>}
 {current&&!form&&<details><summary>Test selected voice</summary>
 <label>Sample line<input maxLength={240} value={text} onChange={e=>{edit(e.target.value);play(null)}}/></label>
 <button className="outline" disabled={lock||!text.trim()} onClick={()=>action('preview')}><Mic2/> Generate sample · may use credits</button>
 {preview?.id===voice&&<audio style={{width:'100%'}} controls src={preview.url}/>}</details>}
 {working&&<p role="status">Working on your voice…</p>}
 {error&&<p role="alert">{error}</p>}
 </section>
}
