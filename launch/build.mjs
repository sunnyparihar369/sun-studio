// Run from the Sunny Studio project root. Use the same compiled tracks for
// the editable template, editor previews and the clean plates in the film.
import {compileMotion} from '../studio/creative.mjs';
import {validateFrame,paintFrame} from '../src/motion.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

const dest='out/follow-the-light',fps=30,background='#020712';
mkdirSync(dest+'/edit/public',{recursive:true});
const shots=[
 ['orbit','First light',7,'Dawn crosses a world of sleeping cities.',"lightStudy('orbit', t);"],
 ['medusa','Afterglow',9,'Below the surface, a pulse of blue turns to gold.',"lightStudy('medusa', t, ease((seconds - 3.65) / 1.15));"]
];
const chosen=process.argv[2];
const ep={id:'follow-light',title:'Follow the Light',channelHandle:'',fps,quality:1080,format:'16x9',animation:'preset',speechMode:'off',scenes:[]};
for (const [i,[id,title,seconds,narration,code]] of shots.entries()){
 if(chosen&&chosen!=='template'&&chosen!==id)continue;
 const motion=await compileMotion({code,frames:seconds*fps,fps,format:ep.format,background,speechMode:'off'});
 const prefix='public/motion/'+motion.hash;
 const track=JSON.parse(gunzipSync(readFileSync(prefix+'.json.gz'))).map(validateFrame);
 console.log(id,motion.hash,motion.changed);
 ep.scenes.push({id,chapter:title,type:i?'outro':'hook',durationSec:seconds,cleanPlate:true,narration,transition:'cut',data:{headline:title},
  film:{number:1,beat:narration,set:'',action:'',light:'',camera:'',backdrop:'',foreground:''},
  art:{title,focus:title,background,face:'sans',ink:'#ffffff',accent:'#ffbc44',motion:'custom',image:'/motion/'+motion.hash+'.png'},
  motionCode:{code,format:ep.format,attempt:1,review:'Follow the Light',...motion}});
 if(chosen==='template')continue;
 for(const portrait of id==='medusa'?[false,true]:[false]){
  const w=portrait?540:960,h=portrait?960:540;
  const c=createCanvas(w*2,h*2),ctx=c.getContext('2d');
  const movie=dest+'/edit/public/'+id+(portrait?'-vertical':'')+'.mp4';
  const encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',w*2+'x'+h*2,'-r',String(fps),'-i','-','-an','-c:v','libx264','-crf','13','-threads','4','-preset','veryfast','-pix_fmt','yuv420p','-colorspace','bt709','-vf','scale=out_color_matrix=bt709',movie],{stdio:['pipe','inherit','inherit'],windowsHide:true});
  const done=once(encoder,'close');
  for(const [i,frame] of track.entries()){
   paintFrame(ctx,frame,w,h,background,{},createCanvas);
   if(i%60===0)console.log(movie,i);
   // Wait for the write before reusing the native backing store.
   await new Promise((ok,bad)=>encoder.stdin.write(c.data(),err=>err?bad(err):ok()));
  }
  encoder.stdin.end();if((await done)[0])throw Error('Encoding failed');
 }
}
if(ep.scenes.length===shots.length)writeFileSync('episodes/studio-follow-light.json',JSON.stringify(ep,null,2)+'\n');
