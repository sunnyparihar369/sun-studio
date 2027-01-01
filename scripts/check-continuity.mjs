import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync,writeFileSync} from 'node:fs';
import {continuity} from '../studio/continuity.mjs';
const [file,props,format,output,pattern,grid]=process.argv.slice(2);
const {episode}=JSON.parse(readFileSync(props,'utf8'));
const [w,h]=format==='9x16'?[90,160]:[160,90],size=w*h*3;
let length=0;
const cuts=[],midpoints=[];
for(const s of episode.scenes){
 cuts.push(length,...(s.motionCode?.analysis?.audit?.cutFrames||[]).map(i=>length+i));
 const frames=Math.max(15,Math.round(s.durationSec*(episode.fps||30)));
 midpoints.push(length+Math.ceil(frames*.55-1e-7));length+=frames;
}
const check=continuity(w,h,cuts,3);
// Select full-resolution stills before downscaling. The single decoder feeds
// both the exact scene midpoints and the low-resolution continuity stream.
const n=midpoints.length,tiles=Math.min(12,n),cols=Math.min(format==='9x16'?4:3,n);
const indices=Array.from({length:tiles},(_,i)=>n>12?Math.round(i*(n-1)/11):i);
const select=arr=>"select='"+arr.map(i=>'eq(n,'+i+')').join('+')+"'";
const scale='scale='+w+':'+h+':flags=area';
const filters='[0:v]split[a][b];[a]'+scale+'[scan];[b]'+select(midpoints)+',split[still][sheet];[sheet]'+
 select(indices)+',scale='+(format==='9x16'?360:640)+':-1,tile='+cols+'x'+Math.ceil(tiles/cols)+':nb_frames='+tiles+'[grid]';
const args=pattern?['-filter_complex',filters,'-map','[still]','-fps_mode','passthrough','-threads','2',pattern,
 '-map','[grid]','-frames:v','1',grid,'-map','[scan]']:['-vf',scale];
const proc=spawn('ffmpeg',['-nostdin','-v','error','-y','-i',file,'-an',...args,
 '-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{windowsHide:true,stdio:['ignore','pipe','inherit']});
const done=once(proc,'close');
let buffer=Buffer.alloc(0),i=0;
for await(const chunk of proc.stdout){
 buffer=Buffer.concat([buffer,chunk]);
 while(buffer.length>=size){
  check.push(buffer.subarray(0,size),i++);
  buffer=buffer.subarray(size);
 }
}
if((await done)[0]!==0||buffer.length||i!==length)throw Error('Review expected '+length+' frames, decoded '+i);
writeFileSync(output,JSON.stringify({frames:i,width:w,height:h,issues:check.issues}));
console.log('[review] '+i+' frames · '+check.issues.length+' possible single-frame changes');
