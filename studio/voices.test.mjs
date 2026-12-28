import { studioSetting } from './environment.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {voiceStore,normalizeProfile} from './voices.mjs';

const demo={name:'Studio voice',kind:'custom',key:'private-test-key',header:'X-Key',voice:'Nova',url:'http://127.0.0.1:9001/speech',body:'{"line":"{{text}}","speaker":"{{voice}}"}',response:'data.0.sound'};
test('only public descriptors are listed, removed profiles cannot be resolved',t=>{
 const dir=mkdtempSync(join(tmpdir(),'sun-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'keys.json');
 const store=voiceStore(file,(s,open)=>open?Buffer.from(s,'base64').toString():Buffer.from(s).toString('base64'));
 const id=store.create(demo);
 assert.equal(store.resolve(id).key,demo.key);
 for(const s of [JSON.stringify(store.list()),readFileSync(file,'utf8')])assert.ok(!s.includes(demo.key)&&!s.includes(demo.url));
 store.remove(id);
 assert.throws(()=>store.resolve(id));
 for(const url of ['file:///test','http://example.com','https://user:pw@example.org','https://example.org/?key=unsafe'])assert.throws(()=>normalizeProfile({...demo,url}));
 assert.throws(()=>normalizeProfile({...demo,header:'Host'}));
 assert.throws(()=>normalizeProfile({...demo,body:'{"missing":true}'}));
});
test('Windows vault round-trips a multilingual profile across server restarts',{skip:process.platform!=='win32'},t=>{
 const dir=mkdtempSync(join(tmpdir(),'sun-windows-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'profiles.json');
 const id=voiceStore(file).create({...demo,voice:'आवाज़'});
 const saved=voiceStore(file).resolve(id);
 assert.equal(saved.key,demo.key);assert.equal(saved.voice,'आवाज़');
 assert.ok(!readFileSync(file,'utf8').includes(demo.key));
});
test('local voice bridge handles nested base64, spoken text, audio timing, cache and redacted failures',{skip:studioSetting('TEST_SPEECH')!=='1'},async t=>{
 const wav=Buffer.alloc(24044);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
 wav.write('data',36);wav.writeUInt32LE(24000,40);
 const requests=[];
 const server=createServer(async(req,res)=>{
  let input='';for await(const bytes of req)input+=bytes;
  requests.push({header:req.headers['x-key'],body:JSON.parse(input)});
  if(requests.length===2){res.statusCode=401;return res.end(demo.key)}
  if(requests.length===3)return res.end('malformed');
  const words=requests.length===4?[{start:0,end:.13},{start:.22,end:.4}]:undefined;
  res.end(JSON.stringify({data:[{sound:wav.toString('base64')}],words}));
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 t.after(()=>server.close());
 const dir=mkdtempSync(join(tmpdir(),'sun-')),file=join(dir,'episode.json');
 const store=voiceStore(join(dir,'profiles.json'),null);
 const id=store.create({...demo,url:'http://127.0.0.1:'+server.address().port+'/tts'});
 t.after(()=>{rmSync(dir,{recursive:true,force:true});rmSync(join('public','audio',id),{recursive:true,force:true})});
 const text='A "line"\nwith {{model}} and नमस्ते';
 function synth(line,narration='Caption'){
  writeFileSync(file,JSON.stringify({id,scenes:[{id:'s1',speechText:line,narration}]}));
  return new Promise((ok,fail)=>{
   const child=spawn('python',['-X','utf8','scripts/tts_profile.py',file],{windowsHide:true});
   child.stdin.end(JSON.stringify({profile:store.resolve(id),pace:1,fit:false}));
   let logs='';for(const pipe of [child.stdout,child.stderr])pipe.on('data',d=>logs+=d);
   child.on('error',fail);child.on('close',code=>ok({code,logs}));
  });
 }
 assert.deepEqual((await synth(text)).code,0);
 assert.equal((await synth(text)).code,0);
 assert.deepEqual(requests,[{header:demo.key,body:{line:text,speaker:'Nova'}}]);
 const data=readFileSync(file,'utf8');
 assert.ok(!data.includes(demo.key));
 const scene=JSON.parse(data).scenes[0];
 assert.ok(scene.voiceSeconds>.44&&scene.durationSec>.78);
 for(const line of ['denied','invalid response']){
  const {code,logs}=await synth(line);assert.notEqual(code,0);assert.ok(!logs.includes(demo.key));
 }
 for(const narration of ['First caption','Edited caption']){
  assert.equal((await synth('voice track',narration)).code,0);
  const {captions}=JSON.parse(readFileSync(file,'utf8')).scenes[0];
  assert.deepEqual(captions,[{word:narration.split(' ')[0],start:0,end:.13},{word:'caption',start:.22,end:.4}]);
 }
 assert.equal(requests.length,4,'reuse the recorded word clock when only displayed text changes');
});
