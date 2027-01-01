// Local, offline proof through the same worker used by Creative Animator.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {compileMotion} from './creative.mjs';
import {sampleCount} from '../src/cinema/sampling.mjs';
const mode=process.argv[2]||'draft';
sampleCount(mode);
const code=readFileSync('studio/night-platform.shot.txt','utf8'),background='#17263c';
const frames=90,fps=30,format='16x9';
const result=await compileMotion({code,format,frames,fps,spatial:true,background,actionFrame:44,physical:true});
console.log(result.hash,result.analysis.audit,result.analysis.window);
assert.ok(result.analysis.audit.contacts>0);
assert.deepEqual(result.analysis.audit.issues,[]);
const shot={id:'run',chapter:'Last train',durationSec:frames/fps,narration:'',cleanPlate:true,transition:'cut',
 type:'hook',data:{headline:''},film:{number:1,beat:'The last train passes'},art:{background,focus:'Runner',title:'Last train'},
 motionCode:{...result,code,format}};
const episode={id:'sun-cinema-proof',title:'Last train',channelHandle:'',fps,format,quality:480,renderMode:mode,scenes:[shot]};
mkdirSync('out/sun-cinema-proof',{recursive:true});
writeFileSync('out/sun-cinema-proof/episode.json',JSON.stringify(episode));
console.log('Ready for python scripts/render_episode.py out/sun-cinema-proof/episode.json --format 16x9');
