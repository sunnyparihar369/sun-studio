import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {zipSync,strToU8} from 'fflate';
import {newest,updateFeed} from './updates.mjs';
import {updateService} from './update-service.mjs';
import {activate,unpack,safeName,checkGit,zipChanges} from './update-install.mjs';

function temp(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sun update '));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}));
 return dir;
}
const release=(version,extra={})=>({tag_name:'v'+version,body:'Notes for '+version,published_at:'2026-12-12',...extra});
test('stable versions, beta ordering, drafts and invalid tags',()=>{
 const rows=[release('1.0.0-beta.2',{prerelease:true}),release('1.0.0-beta.10',{prerelease:true}),
  release('2.0.0',{draft:true}),release('3.0.0',{prerelease:true,draft:true}),release('4.0.0/../escape')];
 assert.equal(newest(rows,'0.9.0'),null);
 assert.equal(newest(rows,'1.0.0-beta.3').tag,'v1.0.0-beta.10');
 rows.push(release('1.0.0'));assert.equal(newest(rows,'1.0.0-beta.10').tag,'v1.0.0');
 assert.equal(newest(rows,'1.0.0'),null);
});
test('daily checks are cached across sessions, skip is per release and Later expires',async t=>{
 let now=10000,calls=0,version='1.1.0';
 const options={dir:temp(t),current:'1.0.0',offline:false,clock:()=>now,request:async url=>{
  calls++;assert.equal(url,'https://api.github.com/repos/sunnyparihar369/sun-studio/releases?per_page=100');
  return Response.json([release(version)]);
 }};
 const feed=updateFeed(options);
 const [result]=await Promise.all([feed.check(),feed.check()]);assert.ok(result.notify);
 feed.preference('later',result.release);
 const reopened=updateFeed(options);
 assert.equal((await reopened.check()).notify,false);assert.equal(calls,1);
 now+=86400000;assert.ok((await reopened.check()).notify);
 reopened.preference('skip',result.release);assert.equal((await reopened.check(true)).notify,false);
 version='1.1.1';assert.ok((await reopened.check(true)).notify);
 reopened.preference('automatic',{enabled:false});
 now+=86400000;await reopened.check();assert.equal(calls,4);
 const offline=updateFeed({...options,offline:true});
 await offline.check(true);assert.equal(calls,4);
});
test('never install from a stale check, a browser-provided URL, or during production',async t=>{
 let busy=true,failed=false;
 const service=updateService({port:3917,dir:temp(t),current:'1.0.0',idle:()=>!busy,
  request:async()=>failed?new Response(null,{status:503}):Response.json([release('1.0.1')]),
  start:()=>assert.fail('should not start')});
 if((await service.handle({op:'status'})).offline)return;
 const {release:r}=await service.handle({op:'check'});
 const install={op:'install',confirm:true,tag:r.tag};
 await assert.rejects(service.handle({...install,tag:'https://other.example'}),/Review/);
 await assert.rejects(service.handle({...install,confirm:false}),/Review/);
 await assert.rejects(service.handle(install),/Finish/);
 busy=false;failed=true;
 await assert.rejects(service.handle(install),/unavailable/);
 assert.equal(service.locked(),false);
});
function put(dir,name,value){
 const file=path.join(dir,name);
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);
}
function bundle(version,more={}){
 const pkg=JSON.stringify({name:'sun-studio',version});
 const files={'package.json':pkg,'package-lock.json':pkg,'studio/server.mjs':version,'studio/app.jsx':'ui','README.md':'readme',...more};
 return zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>['sun-studio-'+version+'/'+k,strToU8(v)])));
}
function fixture(t){
 const root=temp(t),stage=path.join(root,'out','stage'),before=path.join(root,'out','before'),backup=path.join(root,'out','backup');
 const current='1.0.0',version='1.1.0';
 const first=bundle(current,{'removed.txt':'old'});
 unpack(first,root,current);
 const oldFiles=unpack(first,before,current);
 const newFiles=unpack(bundle(version,{'added.txt':'new'}),stage,version);
 put(root,'node_modules/dependency.txt','old');put(stage,'node_modules/dependency.txt','new');
 for(const name of ['.env','out/desk/work/video.mp4','out/account/keys.json','out/style-library/custom','episodes/personal.json','public/models/character.glb'])put(root,name,'private');
 return {root,stage,before,backup,oldFiles,newFiles,current,version};
}
const get=(dir,name)=>fs.readFileSync(path.join(dir,name),'utf8');
function preserved(root){
 for(const name of ['.env','out/desk/work/video.mp4','out/account/keys.json','out/style-library/custom','episodes/personal.json','public/models/character.glb'])assert.equal(get(root,name),'private');
}
test('ZIP rejects traversal, reserved files, version mismatch and conflicting edits',t=>{
 for(const file of ['../outside','C:/x','/abs','test\\a','out/account/secret','.git/config','.env','node_modules/a','folder/CON.txt','file:stream'])assert.throws(()=>safeName(file));
 const {root,stage,before,oldFiles,newFiles}=fixture(t);
 assert.throws(()=>unpack(bundle('1.1.0'),path.join(root,'wrong'),'2.0.0'));
 put(root,'studio/server.mjs','edited');
 assert.throws(()=>zipChanges(root,before,stage,oldFiles,newFiles),/Local changes/);
 assert.equal(get(root,'studio/server.mjs'),'edited');preserved(root);
});
for(const fail of [false,true])test('ZIP '+(fail?'rolls back a failed restart':'upgrades')+' without altering user data',async t=>{
 const plan=fixture(t),{root}=plan,attempts=[];
 const result=await activate(plan,async v=>{
  attempts.push(v);assert.equal(get(root,'studio/server.mjs'),v);
  if(fail&&v===plan.version)throw Error('startup failed');
 });
 assert.equal(result.failed,fail);
 assert.deepEqual(attempts,fail?[plan.version,plan.current]:[plan.version]);
 assert.equal(get(root,'node_modules/dependency.txt'),fail?'old':'new');
 assert.equal(fs.existsSync(path.join(root,'removed.txt')),fail);
 assert.equal(fs.existsSync(path.join(root,'added.txt')),!fail);preserved(root);
});
for(const fail of [false,true])test('Git '+(fail?'restores the previous commit after failed startup':'fast-forwards a clean checkout'),async t=>{
 const plan=fixture(t),{root}=plan;
 const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false',...args],
  {cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']}).toString().trim();
 git('init','-b','main');git('add','studio','package.json','package-lock.json');git('commit','-m','before');
 plan.oldCommit=checkGit(root);
 git('checkout','-b','next');put(root,'studio/server.mjs',plan.version);
 git('add','studio');git('commit','-m','after');plan.commit=git('rev-parse','HEAD');
 git('checkout','main');put(root,'studio/server.mjs','local edit');
 assert.throws(()=>checkGit(root),/Local edits/);put(root,'studio/server.mjs',plan.current);
 const result=await activate(plan,async v=>{
  assert.equal(get(root,'studio/server.mjs'),v);
  if(fail&&v===plan.version)throw Error('startup failed');
 });
 assert.equal(result.failed,fail);assert.equal(checkGit(root),fail?plan.oldCommit:plan.commit);
 assert.equal(get(root,'node_modules/dependency.txt'),fail?'old':'new');preserved(root);
});
