// Offline end-to-end test. No provider credentials, speech or publishing.
import {execFileSync} from 'node:child_process';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {rigFixture} from './rig-fixture.mjs';
import {markedFrame} from './markup.mjs';

const dir='out/acceleration-test';
mkdirSync(dir,{recursive:true});
writeFileSync(dir+'/rig.glb',new Uint8Array(rigFixture()));
const node=(script,args=[],input)=>execFileSync(process.execPath,[script,...args],{input,encoding:'utf8',windowsHide:true});
const {id}=JSON.parse(node('scripts/import-model.mjs',[dir+'/rig.glb']));
const background='#22314b',frames=18,fps=30,format='16x9';
const code='camera(0,1,4,0,.5,0,42);begin(-.5);model("'+id+'",0,seconds,[t]);end();';
const data={spatial:true,code,frames,fps,format,background,actionFrame:9,speechMode:'off',physical:true};
const m=JSON.parse(node('studio/animate-worker.mjs',[],JSON.stringify(data)));
assert.deepEqual(m.models,[id]);
assert.ok(m.analysis.geometryChanges>=16);
const shot={id:'run',chapter:'First',narration:'',type:'hook',cleanPlate:true,transition:'cut',
 film:{number:1,beat:'Move the joint'},data:{headline:''},art:{title:'Test',focus:'Joint',background},
 durationSec:frames/fps,motionCode:{...m,format,code}};
const e={id:'sun-acceleration-test',title:'Movement',channelHandle:'',renderMode:'live',quality:480,fps,format,
 scenes:[shot,{...shot,id:'repeat',chapter:'Second'}]};
const note=await markedFrame(e,0,{hash:m.hash,frame:9,strokes:[[420,380,510,370,550,510,490,620,420,380]]},dir);
assert.match(note.hint,/frame 9/);
writeFileSync(dir+'/episode.json',JSON.stringify(e));
console.log('Model import, review and annotation passed',note.image);
