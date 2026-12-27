import {compileMotion} from './creative.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {explainers} from './explainer-examples.mjs';
import {directions} from './explainer-directions.mjs';

const episodes=[],failures=[];
const quick=process.argv.includes('--check');
for(const {id,title,chapter,line,code,seconds} of explainers){
 const background='#0e1421',classification=directions[id];
 for(const format of ['16x9','9x16']){
  try{
   const frames=(quick?1:seconds)*30;
   const motion=await compileMotion({code,background,format,frames,fps:30,spatial:true,lighting:classification.lighting});
   console.log(id,format,motion.hash,motion.analysis.readcheck);
   if(!quick&&format==='16x9'){
    const ep={id:'explainer-'+id,title:title+' | '+classification.title,channelHandle:'',fps:30,quality:1080,format,
     animation:'preset',explainer:id,speechMode:'off',scenes:[{
      id,chapter,type:'hook',durationSec:seconds,narration:line,transition:'cut',data:{headline:title},
      film:{number:1,beat:line,set:'',action:'',light:'',camera:'',backdrop:'',foreground:''},
      art:{title,focus:chapter,background,face:'sans',ink:'#ffffff',accent:'#ffc354',motion:'custom',image:'/motion/'+motion.hash+'.png'},
      motionCode:{code,format,attempt:1,review:'Editable explainer · '+classification.title,...motion,...(code.includes('wordTime')?{clock:'[]'}:{})}
     }]};
    episodes.push(ep);
   }
  }catch(e){failures.push(id+' '+format+' '+e.message);console.error(failures.at(-1))}
 }
}
if(failures.length)process.exitCode=1;
else if(!quick){
 for(const ep of episodes)writeFileSync('episodes/'+ep.id+'.json',JSON.stringify(ep,null,2)+'\n');
 const base=readFileSync('.gitignore','utf8').replace(/# Explainer tracks\r?\n!episodes\/explainer-\*\.json\r?\n(?:!public\/motion\/[a-f0-9]{64}\*\r?\n?)+/g,'').trimEnd();
 writeFileSync('.gitignore',base+'\n# Explainer tracks\n!episodes/explainer-*.json\n'+episodes.map(ep=>'!public/motion/'+ep.scenes[0].motionCode.hash+'*').join('\n')+'\n');
}
