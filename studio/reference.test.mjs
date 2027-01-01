import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {tmpdir} from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {videoLink,publicIP,referenceGuide,referenceLibrary} from './reference.mjs';
import {motionAudit} from './motion-audit.mjs';
import {shotCount,timeScript,referenceTiming} from './spec.mjs';
import {compileMotion} from './creative.mjs';
import {capture} from '../scripts/capture.mjs';

test('a reference reaches planning, code, actual sampled frames and selective review',async()=>{
 const {directShot}=await import('./creative.mjs');
 const ref={palette:['#101023','#ffc548'],notes:'Use triangular silhouettes.',rhythm:[1,2],median:1.5,transitions:{cut:1},drawing:'flat',motion:'fluid',camera:'static',lighting:'low key'};
 const beat={light:'low',tones:ref.palette,action:'hold',incoming:'fade'};
 const e={animation:'creative',fps:30,format:'16x9',title:'Firefly',referenceBeats:[beat],referenceLook:{light:80,color:15,palette:ref.palette},scenes:[{id:'flight',narration:'A firefly darts into view',durationSec:1}]};
 const plan={genre:'general',movement:'physical',subject:'Firefly',setup:'Empty meadow',action:'Crosses the clearing',outcome:'Reaches the tree',camera:'Locked',light:'Amber',detail:'Glowing abdomen',continuity:'Exit right',moment:.5,word:-1};
 const generate=color=>({title:'Flight',focus:'Firefly',beat:'Crossing',code:"circle(80+800*t,210+50*sin(t*6),40,'"+color+"')"});
 const verdict={pass:true,before:'Left',action:'Moving',after:'Right',craft:'Warm highlight',feedback:'Keep the amber.'};
 const replies=[{shots:[plan]},generate('#3388cc'),{...verdict,pass:false,feedback:'Restore the golden highlight'},generate('#ffc548'),verdict],calls=[];
 await directShot({e,index:0,style:'ref-test',art:{background:'#101023',ink:'#ffffff',accent:'#ffc548',direction:'Low light'},guide:referenceGuide(ref),direction:'Draw a firefly',ask:async(schema,prompt,image)=>{calls.push({prompt,image});return replies.shift()}});
 const motion=e.scenes[0].motionCode;
 assert.equal(motion.attempt,2);
 assert.equal(motion.analysis.look.source.light,80);
 for(const call of calls)assert.match(call.prompt,/"referenceBeat":\{"light":"low"/);
 assert.match(calls[1].prompt,/triangular silhouettes/);
 assert.match(calls[2].prompt,/Reference techniques/);
 assert.match(calls[3].prompt,/Restore the golden highlight/);
 assert.equal(calls[3].image,calls[2].image);
 assert.notEqual(calls[4].image,calls[2].image);
 assert(fs.existsSync(calls[4].image));
});

test('canonical video identifiers only, no local origins, userinfo or arbitrary pages',()=>{
 const id='a123456789_';
 for(const ref of ['youtu.be/'+id+'?si=text','youtube.com/shorts/'+id,'www.youtube.com/watch?v='+id+'&list=one'])
  assert.equal(videoLink('https://'+ref).url,'https://www.youtube.com/watch?v='+id);
 assert.equal(videoLink('https://www.instagram.com/reel/A-123_/').service,'Instagram');
 assert.equal(videoLink('https://media.example.org/post.mp4?x=a').service,'file');
 for(const ref of ['file:///test','https://127.0.0.1/test.mp4','https://2130706433/test.mp4','https://[::1]/test.mp4','https://media.test:444/x.mp4','https://person:password@media.test/a.mp4','https://youtu.be/','https://media.test/list.m3u8'])
  assert.throws(()=>videoLink(ref));
 for(const ip of ['10.20.30.5','192.168.1.2','169.254.169.254','127.1.1.1','172.16.0.1','::1','0.0.0.0'])assert.equal(publicIP(ip),false);
 assert(publicIP('8.8.8.8'));
});

test('reference pacing changes unvoiced timing without losing or adding frames',()=>{
 const e={kind:'short',duration:18,fps:30,referencePace:{median:6,rhythm:[2,8,5]},scenes:Array.from({length:3},()=>({narration:'one two three four'}))};
 assert.equal(shotCount(e),3);
 timeScript(e);
 assert(e.scenes[0].durationSec<e.scenes[1].durationSec);
 assert.equal(e.scenes.reduce((s,x)=>s+Math.round(x.durationSec*30),0),540);
});

test('match cuts preserves the reference clock proportionally with a frame-exact endpoint',()=>{
 const r={median:3,rhythm:[1,3,6],shots:3};
 const e={fps:30,kind:'short',duration:20,scenes:r.rhythm.map(()=>({narration:'A new idea'}))};
 assert.equal(referenceTiming(r,'look',e),undefined);
 assert.throws(()=>referenceTiming({...r,shots:90},'cuts',e));
 e.referencePace=referenceTiming(r,'cuts',e);assert.equal(shotCount(e),3);
 timeScript(e);assert.deepEqual(e.scenes.map(s=>s.durationSec),[2,6,12]);
});

test('tracking honors cuts, reports single-frame jumps and catches a sliding plant',()=>{
 const audit=motionAudit({width:960,height:540,fps:30});
 for(const [i,x] of [4,4,340,4,675,675,682].entries()){
  audit.add(i,[],[...(i===4?[['cut']]:[]),['point','toe',x,100,0,i>=4]]);
 }
 const {issues,cuts}=audit.result();
 assert.equal(cuts,1);assert(issues.some(x=>x.kind==='snap'&&x.frame===2));
 assert(issues.some(x=>x.kind==='contact'&&x.frame===6&&x.blocking));
 assert(!issues.some(x=>x.frame===4));
});

test('a generated shot compiles with motion anchors, camera math and a reference comparison',async()=>{
 const input={format:'16x9',background:'#081421',fps:30,frames:30,referenceLook:{light:116,color:22},
  code:"const p=cinema.hinge([10,10],[90,90],70,70);if(!p.reachable)throw Error('bad hinge'); const x=100+t*500;watchPoint('orb',x,0);circle(x,410-90*cinema.bounce(3,seconds),52,'#ffa030')"};
 const res=await compileMotion(input);
 assert.equal(res.analysis.audit.frames,30);
 assert(res.analysis.audit.observations>=30);
 assert.equal(res.analysis.look.source.light,116);
 assert(Number.isFinite(res.analysis.look.render.color));
 await assert.rejects(compileMotion({...input,code:input.code+";watchPoint('toe',x,0,0,true)"}),/Planted point slid/);
});

export const bvh=`HIERARCHY
ROOT Hip
{
 OFFSET 0 0 0
 CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
 JOINT Arm
 {
  OFFSET 0 6 0
  CHANNELS 3 Zrotation Xrotation Yrotation
  End Site
  {
   OFFSET 0 4 0
  }
 }
}
MOTION
Frames: 3
Frame Time: 0.5
0 0 0 0 0 0 0 0 0
2 0 0 0 0 0 80 0 0
4 0 0 0 0 0 40 0 0`;
test('BVH import produces numeric articulated motion without file references',()=>{
 const shot=capture(bvh,5);
 assert.match(shot,/cinema.lens/);
 assert.match(shot,/segment/);
 assert.doesNotMatch(shot,/NaN|Infinity|Hip|ROOT/);
 assert.throws(()=>capture('bad',3));
});

test('local reference persists a reusable guide without retaining frames or the media',async t=>{
 if(spawnSync('python',['-c','import numpy']).status!==0||spawnSync('ffmpeg',['-version']).status!==0||spawnSync('ffprobe',['-version']).status!==0)return t.skip('Reference tools not installed');
 const root=fs.mkdtempSync(path.join(tmpdir(),'sun-reference-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const bank=referenceLibrary(root);
 const clip=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=30:duration=2','-c:v','mpeg4','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
 assert.equal(clip.status,0);
 const feed=()=>Readable.from([clip.stdout]);
 const draft=await bank.inspect({stream:feed(),ignore:true,smart:true,ask:async(schema,prompt,image)=>{
  assert(fs.statSync(image).size>0);
  assert.match(prompt,/separate gesture sample of 3 frames/);
  assert.match(prompt,/lower 36% is excluded/);
  return {linework:'Clean contours.'};
 }});
 assert(draft.reference.palette.length>=2);assert.match(draft.reference.notes,/Clean contours/);
 assert.equal(draft.reference.sheet,undefined);
 assert.equal(draft.reference.coverTimes,undefined);
 assert(draft.covers.length>0);
 assert.deepEqual(fs.readdirSync(root),[]);
 const item=bank.save({...draft,name:'Bright Sky',notes:'Simple forms'});
 assert.throws(()=>bank.save({...draft,name:'Duplicate',notes:''}));
 const library=referenceLibrary(root);
 assert.equal(library.list()[0].slug,item.slug);
 assert.match(referenceGuide(library.lookup(item.slug).reference),/Simple forms/);
 assert(library.picture(item.slug).length>500);
 library.hide(item.slug);assert(!referenceLibrary(root).list().length);
 assert.equal(fs.readdirSync(root).length,1);
 await assert.rejects(bank.inspect({stream:Readable.from([Buffer.from('invalid')])}));
 assert.equal(fs.readdirSync(root).length,1);
});

test('portrait cover choices survive restart with only the selected JPEG saved outside the guide',async t=>{
 if(spawnSync('python',['-c','import numpy']).status!==0||spawnSync('ffmpeg',['-version']).status!==0||spawnSync('ffprobe',['-version']).status!==0)return t.skip('Reference tools not installed');
 const root=fs.mkdtempSync(path.join(tmpdir(),'sun-covers-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const clip=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc=size=180x320:rate=30:duration=3','-c:v','mpeg4','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
 assert.equal(clip.status,0);
 const bank=referenceLibrary(root);
 const {id,covers}=await bank.inspect({stream:Readable.from([clip.stdout]),ignore:false});
 assert(covers.length>=3);
 assert.match(covers[0],/^data:image\/jpeg;base64,/);
 assert.notEqual(covers[0],covers[1]);
 assert.deepEqual(fs.readdirSync(root),[]);
 const meta={id,name:'Daybreak',notes:'Use long shadows.'};
 for(const cover of [-1,covers.length,'other.jpg',1.5])assert.throws(()=>bank.save({...meta,cover}),/Choose a cover/);
 const item=bank.save({...meta,cover:1});
 assert.deepEqual(fs.readdirSync(root).sort(),[item.slug+'.jpg',item.slug+'.json']);
 const restored=referenceLibrary(root);
 assert.deepEqual(restored.picture(item.slug),Buffer.from(covers[1].split(',')[1],'base64'));
 assert.doesNotMatch(JSON.stringify(restored.list()),/base64|coverTimes/);
 assert.throws(()=>restored.picture('../test'));
});
