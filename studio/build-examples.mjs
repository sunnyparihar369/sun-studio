import {compileMotion} from './creative.mjs';
import {writeFileSync} from 'node:fs';
import {examples} from './showcase.mjs';
const hashes=[];
for(const {id,title,chapter,line,code,seconds} of examples){
 const background='#0b1320',format='16x9';
 const motion=await compileMotion({code,background,spatial:true,frames:seconds*30,fps:30,format});
 const ep={id:'studio-'+id,title:title+' | '+chapter,channelHandle:'',fps:30,quality:1080,format,animation:'preset',scenes:[{
   id,chapter,type:'hook',durationSec:seconds,narration:line,transition:'cut',data:{headline:title},
   film:{number:1,beat:line,set:'',action:'',light:'',camera:'',backdrop:'',foreground:''},
   art:{title,focus:chapter,background,face:'sans',ink:'#fffdf8',accent:'#ffbd48',motion:'custom',image:'/motion/'+motion.hash+'.png'},
   motionCode:{code,format,attempt:1,review:'Procedural demonstration',...motion}
 }]};
 writeFileSync('episodes/studio-'+id+'.json',JSON.stringify(ep,null,2)+'\n');
 hashes.push(motion.hash);
 console.log(id,motion.hash,motion.frames,motion.changed);
}
const {readFileSync}=await import('node:fs');
const base=readFileSync('.gitignore','utf8').replace(/# Procedural showcase\r?\n!episodes\/studio-\*\.json\r?\n(?:!public\/motion\/[a-f0-9]{64}\*\r?\n?)+/g,'').trimEnd();
writeFileSync('.gitignore',base+'\n# Procedural showcase\n!episodes/studio-*.json\n'+hashes.map(hash=>'!public/motion/'+hash+'*').join('\n')+'\n');
