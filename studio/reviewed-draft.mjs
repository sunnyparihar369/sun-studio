import fs from 'node:fs';
import path from 'node:path';
import {specification} from './spec.mjs';
import {budget,localIssues} from './story.mjs';
import {prepareArt} from './art-direction.mjs';

// Only recover the pre-approval stage. A new manual run owns all subsequent edits.
export function reviewedDraft(root,{id,style,voice}){
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Choose a saved draft.');
 const dir=path.join(root,id);
 if(fs.existsSync(path.join(dir,'episode.json')))throw Error('This production already passed script approval.');
 const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
 const data=read('treatment.json'),live=read('live.json');
 if(data.review?.ok!==true||!data.story||!Array.isArray(data.scenes)||!Array.isArray(data.alternatives))
  throw Error('No reviewed script was saved for this production.');
 if(live.messages?.some(m=>m.kind==='direct'))throw Error('This draft has live edits that need separate review.');
 const spec=specification(data.spec),pace=data.spec.referencePace;
 const limit=budget({...spec,referencePace:pace},voice?3.4:2.5);
 if(data.scenes.length!==limit.shots||localIssues(data,limit).length)
  throw Error('The saved script does not match the requested narration or timing.');
 const art=prepareArt(read('agent-1.txt'),true);
 const styleMode=pace?.match?'cuts':pace?'tempo':'look';
 return {data,art,options:{...spec,style,styleMode,voice,source:'scratch',brief:live.topic,hook:data.scenes[0].narration}};
}
