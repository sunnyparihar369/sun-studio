import {mkdirSync,writeFileSync,copyFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {cast} from '../studio/cast.mjs';
const path=resolve('out/follow-the-light'),publicDir=path+'/edit/public';
mkdirSync(publicDir+'/mascots',{recursive:true});
for(const a of cast)copyFileSync('studio'+a.src,publicDir+a.src);
for(const [key,name] of Object.entries({
 'arc':'out/arc55-16x9.mp4',
 'ink':'out/showreel/out/sunny-study-ink-16x9.mp4',
 'train':'out/showreel/out/sunny-local-16x9-16x9.mp4',
 'whale':'out/showreel/out/sunny-study-tide-16x9.mp4'
})){
 if(existsSync(name))copyFileSync(name,publicDir+'/'+key+'.mp4');
 if(!existsSync(publicDir+'/'+key+'.mp4'))throw Error('Missing studio excerpt '+name);
}
copyFileSync('studio/sunny.svg',publicDir+'/sunny.svg');
const props=path+'/props.json';
writeFileSync(props,'{}');
const cuts=[0,255,450,795,1035,1185,1560,1680];
const jobs=cuts.slice(1).map((end,i)=>({id:'reel-'+i,range:[cuts[i],end-1],output:path+'/edit/reel-'+i+'.mp4',cached:path+'/edit/reel-'+i+'.cache.mp4'}));
const manifest={compositionId:'SunnyLaunch',publicDir,props,concurrency:3,spatial:false,jobs};
writeFileSync(path+'/jobs.json',JSON.stringify(manifest,null,2));
for(const job of jobs)writeFileSync(path+'/'+job.id+'.json',JSON.stringify({...manifest,jobs:[job]}));
