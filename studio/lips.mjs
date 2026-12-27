import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,mkdirSync,readFileSync,rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
const execute=promisify(execFile);
export const executable=process.env.RHUBARB_PATH||path.resolve('out/tooling/Rhubarb-Lip-Sync-1.14.0-Windows/rhubarb.exe');

export function trimCues(cues,offset,duration){
 if(!Array.isArray(cues)||!Number.isFinite(offset)||offset<0||!Number.isFinite(duration)||duration<=0)throw Error('Invalid speech timing');
 const result=[];
 for(const {value,start,end} of cues){
  if(!/^[A-HX]$/.test(value)||!Number.isFinite(start)||!Number.isFinite(end)||end<start)throw Error('Invalid mouth cue');
  if(end<=offset||start>=offset+duration)continue;
  result.push({value,start:Math.max(0,start-offset),end:Math.min(duration,end-offset)});
 }
 return result;
}
export async function syncSpeech(scene,progress=()=>{}){
 if(!scene.audioFile){delete scene.lipSync;return}
 const file=scene.audioFile,offset=scene.voiceOffset||0,duration=scene.durationSec;
 if(!/^audio\/[a-zA-Z0-9_/-]+\.wav$/i.test(file))throw Error('Lip-sync requires a local narration WAV under public/audio');
 if(scene.lipSync?.file===file&&scene.lipSync.offset===offset&&scene.lipSync.duration===duration)return;
 if(!existsSync(executable))throw Error('Install Rhubarb Lip Sync or set RHUBARB_PATH to the executable.');
 progress('Timing mouth shapes to '+scene.chapter);
 mkdirSync('out/mouth-cues',{recursive:true});
 const target=path.resolve('out/mouth-cues',randomUUID()+'.json');
 try{
  await execute(executable,['-r','phonetic','-f','json','--threads','2','-q','-o',target,path.resolve('public',file)],{timeout:90000,windowsHide:true,maxBuffer:4000000});
  const {mouthCues}=JSON.parse(readFileSync(target,'utf8'));
  scene.lipSync={file,offset,duration,cues:trimCues(mouthCues,offset,duration)};
 }finally{rmSync(target,{force:true})}
}
