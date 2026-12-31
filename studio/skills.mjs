import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
export const channelVoice=fs.readFileSync(new URL('./channel-voice.md',import.meta.url),'utf8');

const execute=promisify(execFile);
const root=path.join(os.homedir(),'.codex');
const registry={
 viral:'swipe.py',plan:null,script:'hookscore.py',shorts:null,edit:'deadair.py',
 package:'title.py',seo:null,chapters:'chapters.py',audit:null,retention:'retention.py',comment:null
};
function file(name,part='SKILL.md'){
 if(!Object.hasOwn(registry,name))throw Error('Unknown YouTube skill');
 return path.join(process.env.PAISA_SKILLS_DIR||path.join(root,'skills'),'yt-'+name,part);
}
export function inventory(){
 return Object.entries(registry).map(([name,tool])=>({name:'yt-'+name,ready:fs.existsSync(file(name))&&
 (!tool||fs.existsSync(file(name,tool)))&&(!['script','viral'].includes(name)||fs.existsSync(file('script','hooks.json')))}));
}
export const guide=(...names)=>references(names,true);
export const editorialGuide=(...names)=>references(names,false);
function references(names,includeVoice){
 const sections=names.filter(name=>fs.existsSync(file(name))).map(name=>'yt-'+name+'\n'+fs.readFileSync(file(name),'utf8')
  .replace(/^---[\s\S]*?\n---\s*/,'').split('## The gate')[0].replace(/## Before you write[\s\S]*?(?=\n## )/,''));
 if(names.includes('script')&&fs.existsSync(file('script','hooks.json')))sections.push(JSON.stringify(JSON.parse(fs.readFileSync(file('script','hooks.json'),'utf8')).hooks.map(({name,shape})=>({name,shape}))));
 const voice=path.join(root,'youtube','voice.md');
 return ['Apply the following editorial references to this stage only. The studio handles tool execution, reviews and delivery separately. Never run tools, take actions, ask questions or claim unavailable evidence. Follow the final task and JSON schema over the examples and conversational formatting.',
 ...sections,includeVoice?channelVoice:'Follow the configured niche, pitch language and style. Treat any examples in the references as illustrations only.',includeVoice&&fs.existsSync(voice)?'Additional style reference only: '+JSON.stringify(fs.readFileSync(voice,'utf8').slice(0,4500)):'',
 'Studio task for this stage:\n'].join('\n');
}

// Only fixed local executables receive arguments. Source material goes into temporary files.
async function run(name,data,{ext='json',args=[],transcript}={}){
 const script=file(name,registry[name]);
 if(!fs.existsSync(script))throw Error('Optional yt-'+name+' helper is not installed.');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'paisa-yt-'));
 const input=path.join(dir,'source.'+ext),extra=path.join(dir,'timeline.json');
 try{
  fs.writeFileSync(input,ext==='json'?JSON.stringify(data):data);
  if(transcript){
   fs.writeFileSync(extra,JSON.stringify({segments:transcript}));
   args=[...args,'--transcript',extra];
  }
  const {stdout}=await execute('python',['-X','utf8','-B',script,input,...args,'--json'],{windowsHide:true,timeout:30000,maxBuffer:4000000});
  return JSON.parse(stdout);
 }catch(err){
  throw Error('yt-'+name+' could not process this input. '+(err.code==='ENOENT'?'Check Python and the installed skill.':name==='retention'?'Provide at least 8 numeric position and audience rows.':name==='edit'?'Check subtitle timestamps.':'Check the skill installation and input.'));
 }finally{
  for(const p of [input,extra])if(fs.existsSync(p))fs.unlinkSync(p);
  fs.rmdirSync(dir);
 }
}
export const line=s=>s.replace(/\s+/g,' ').trim();
export const hooks=rows=>!fs.existsSync(file('script',registry.script))||!fs.existsSync(file('script','hooks.json'))?rows.map(v=>({hook:line(v),verdict:null})):run('script',rows.map(line).join('\n'),{ext:'txt'});
export const titles=(rows,thumb)=>!fs.existsSync(file('package',registry.package))?rows.map(v=>({title:line(v),score:null,issues:[]})):run('package',rows.map(line).join('\n'),{ext:'txt',args:['--thumb',line(thumb)]});
export const swipe=videos=>run('viral',videos,{args:['--min','0']});
export function timeline(e){
 let frames=0;
 return e.scenes.map(s=>{
  const start=frames/e.fps;
  frames+=Math.max(15,Math.round(s.durationSec*e.fps));
  return {start,end:frames/e.fps,text:s.narration};
 });
}
export async function boundaries(e){
 const segments=timeline(e),duration=segments.at(-1).end;
 if(duration<30)return [];
 if(segments.length>=6&&fs.existsSync(file('chapters',registry.chapters))){
  const r=await run('chapters',{segments},{args:['--target','8']});
  const starts=r.chapters.map(c=>Math.floor(c.start));
  if(r.valid&&starts[0]===0&&starts.every((s,i)=>(starts[i+1]??duration)-s>=10))return starts;
 }
 const starts=[];
 for(const {start} of segments){
  const t=Math.floor(start);
  if((!starts.length||t-starts.at(-1)>=10)&&duration-t>=10)starts.push(t);
 }
 return starts.length>=3?starts:[];
}
export function retention(e,csv,axis){
 const segments=timeline(e),duration=segments.at(-1).end;
 // Explicit units avoid the helper misreading a short video's seconds as percentages.
 const rows=csv.trim().split(/\r?\n/).map(row=>row.replace(/["%]/g,'').split(',').slice(0,2).map(v=>v.trim()?Number(v):NaN))
  .filter(row=>row.length===2&&row.every(Number.isFinite));
 const max=axis==='seconds'?duration:100;
 if(rows.length<8||rows.some(([x,y],i)=>x<0||x>max+.01||y<0||(i&&x<=rows[i-1][0])))
  throw Error('Use at least 8 increasing positions within this cut and audience percentages. Check position units.');
 return run('retention',rows.map(([x,y])=>[Math.min(100,x/max*100),y].join(',')).join('\n'),{ext:'csv',args:['--duration',String(duration)],transcript:segments});
}
export async function edits(input){
 const {cuts,removed,duration}=await run('edit',typeof input==='string'?input:{segments:input},{ext:typeof input==='string'?'srt':'json'});
 return {cuts,removed,duration};
}
export async function pacing(e){
 const times=timeline(e),segments=[];
 for(const [i,s] of e.scenes.entries()){
  const {start,end}=times[i];
  if(s.captions?.length){
   for(const c of s.captions)segments.push({start:start+c.start,end:start+c.end,text:c.word});
  }else if(/^audio\/[\w/-]+\.wav$/.test(s.audioFile)){
   // Speech boundaries only. Never assign invented words to audio spans.
   const {stderr}=await execute('ffmpeg',['-hide_banner','-nostats','-i','public/'+s.audioFile,'-af','silencedetect=noise=-38dB:d=0.1','-f','null','-'],{windowsHide:true,timeout:30000});
   const length=stderr.match(/Duration: (\d+):(\d+):([\d.]+)/);
   if(!length)return null;
   let from=0;
   const add=to=>{
    const offset=s.voiceOffset||0;
    const a=start+Math.max(0,from-offset),b=Math.min(end,start+to-offset);
    if(b>a)segments.push({start:a,end:b,text:''});
   };
   for(const [,kind,value] of stderr.matchAll(/silence_(start|end): ([\d.]+)/g)){
    if(kind==='start')add(+value);
    else from=+value;
   }
   add(+length[1]*3600+length[2]*60+Number(length[3]));
  }else return null;
 }
 return segments.length?edits(segments):null;
}
