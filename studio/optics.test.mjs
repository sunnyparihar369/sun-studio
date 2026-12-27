import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {validateSpace} from '../src/spatial.mjs';
import {mechanics} from './optics-foley.mjs';

const camera=['camera',0,0,8,0,0,0,25];
const lens=['cineLens',.5,.5,.5,-1,.25,0];
test('the cinema lens accepts bounded controls and a single assembly',()=>{
 validateSpace([camera,lens]);
 for(const invalid of [lens.slice(0,-1),[...lens,0],['cineLens',.5,-1,0,0,0,0],['cineLens',0,0,0,2.1,0,0],['cineLens',0,0,0,0,0,'yes']])
  assert.throws(()=>validateSpace([camera,invalid]),/cineLens/);
 assert.throws(()=>validateSpace([camera,lens,lens]),/cineLens/);
});
test('the ARC 55 template uses the editable shot, with the iris, focus pull and assembly on the saved clock',()=>{
 const e=JSON.parse(readFileSync('episodes/studio-arc55.json','utf8'));
 const [scene]=e.scenes;
 assert.equal(scene.motionCode.code,readFileSync('studio/arc55.shot.txt','utf8').trim());
 const frames=JSON.parse(gunzipSync(readFileSync('public/motion/'+scene.motionCode.hash+'.json.gz')));
 assert.equal(frames.length,scene.durationSec*e.fps);
 const controls=frames.map(f=>validateSpace(f).find(op=>op[0]==='cineLens'));
 assert.ok(controls.every(Boolean));
 assert.ok(controls[0][2]<.1&&controls[30][2]>.8);
 assert.ok(controls[90][1]>controls[52][1]+.7);
 assert.equal(controls[155][3],1);
 assert.equal(controls[207][3],0);
 assert.equal(controls.at(-1)[6],1);
 const sound=readFileSync('public/'+scene.sfx[0].file);
 assert.equal(sound.readUInt32LE(24),48000);
 assert.equal(sound.readUInt32LE(40),48000*scene.durationSec*4);
 assert.deepEqual(mechanics(scene.durationSec),sound);
});
