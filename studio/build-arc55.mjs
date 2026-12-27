import {compileMotion} from './creative.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {reviewSpace} from './space-review.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {mechanics} from './optics-foley.mjs';
const code=readFileSync('studio/arc55.shot.txt','utf8').trim();
const format=process.argv.includes('--portrait')?'9x16':'16x9';
const path='out/arc55';
mkdirSync(path,{recursive:true});
const fps=30,frames=315,background='#070910';
const motion=await compileMotion({code,background,format,frames,fps,spatial:true,speechMode:'off'});
const prefix='public/motion/'+motion.hash;
const track=JSON.parse(gunzipSync(readFileSync(prefix+'.json.gz')));
mkdirSync('public/foley',{recursive:true});
writeFileSync('public/foley/arc55.wav',mechanics(frames/fps));
const ep={id:'arc55',title:'ARC 55 | Sunny Optics',channelHandle:'',fps,quality:1080,format,animation:'preset',speechMode:'off',
 scenes:[{id:'prime',chapter:'ARC 55',type:'hook',durationSec:frames/fps,cleanPlate:true,
  narration:'Eleven blades. A fifty-five millimeter prime.',transition:'cut',data:{headline:'ARC 55'},
  sfx:[{atSec:0,volume:.87,file:'foley/arc55.wav',effect:'mechanics'}],
  film:{number:1,beat:'Open the iris, pull focus and separate the optical assembly.',set:'',action:'',light:'',camera:'',backdrop:'',foreground:''},
  art:{title:'ARC 55',focus:'Sunny Optics',background,face:'sans',ink:'#ffffff',accent:'#ff591d',motion:'custom',image:'/motion/'+motion.hash+'.png'},
  motionCode:{code,format,attempt:1,review:'ARC 55 • Procedural optics',...motion}
 }]};
writeFileSync(path+'/'+format+'.json',JSON.stringify(ep,null,2)+'\n');
console.log(format,motion.hash,motion.changed);
const [w,h]=format==='16x9'?[640,360]:[288,512];
const times=[.08,.82,1.56,1.78,2.54,3.21,3.33,4.22,5.17,5.88,6.42,6.84,7.12,7.49,7.83,8,8.81,10.32];
const imgs=await reviewSpace(w,h,times.map(t=>[track[Math.round(30*t)],t]),background,[]);
const sheet=createCanvas(3*w,6*h),ctx=sheet.getContext('2d');
imgs.forEach((im,i)=>ctx.drawImage(im,i%3*w,Math.floor(i/3)*h));
writeFileSync(path+'/frames-'+format+'.jpg',sheet.toBuffer('image/jpeg',93));
if(format==='16x9'){
 writeFileSync('episodes/studio-arc55.json',JSON.stringify(ep,null,2)+'\n');
 const ignore=readFileSync('.gitignore','utf8').replace(/# ARC 55\r?\n!public\/motion\/[a-f0-9]{64}\*\r?\n?/g,'').trimEnd();
 writeFileSync('.gitignore',ignore+'\n# ARC 55\n!'+prefix+'*\n');
}
