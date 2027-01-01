import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {analytics} from './analytics.mjs';
import {openCounts,receiver} from '../scripts/analytics.mjs';

const origin='https://counts.example.org';
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sun-counts-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return {file:path.join(dir,'analytics.json'),env:{SUN_STUDIO_ANALYTICS_ORIGIN:origin}};
}
async function until(check){
 for(let i=0;i<200;i++){if(check())return;await wait(10)}
 assert.fail('Timed out waiting for local analytics');
}
test('off by default, no ID created, destination fixed and opt-in scoped to collector',async t=>{
 const cfg=fixture(t),calls=[];
 cfg.send=async(...args)=>{calls.push(args);return {status:204}};
 const client=analytics(cfg);
 await client.activity();client.exported(randomUUID());
 assert.equal(client.status().enabled,false);assert.equal(fs.existsSync(cfg.file),false);
 for(const value of ['', 'http://example.org','https://x:y@example.org','https://example.org/path']){
  const local=analytics({...cfg,env:{SUN_STUDIO_ANALYTICS_ORIGIN:value}});
  assert.equal(local.status().origin,'');
  assert.throws(()=>local.consent(true,value));
 }
 assert.throws(()=>client.consent(true,'https://other.example.org'));
 assert.equal(calls.length,0);
 client.consent(true,origin);await until(()=>!client.status().pending);
 for(const env of [{...cfg.env,DO_NOT_TRACK:'1'},{SUN_STUDIO_ANALYTICS_ORIGIN:'https://other.example.org'}]){
  const other=analytics({...cfg,env});
  assert.equal(other.status().enabled,false);
  await other.activity();other.exported(randomUUID());
 }
 assert.equal(calls.length,1);
 assert.ok(!JSON.stringify(client.status()).includes(JSON.parse(calls[0][1].body).id));
});
test('only an installation ID and cumulative unique project count leave the client',async t=>{
 let now=Date.UTC(2026,2,2);
 const cfg=fixture(t),sent=[],p=randomUUID();
 cfg.now=()=>now;
 cfg.send=async(url,options)=>{sent.push({url,options});return {status:204}};
 const client=analytics(cfg);
 client.consent(true,origin);
 client.exported(p);client.exported(p);client.exported('not a project');
 await until(()=>!client.status().pending);
 const next=analytics(cfg);
 await next.activity();next.exported(p);
 now+=86400000;await next.activity();await next.activity();
 assert.deepEqual(sent.map(v=>JSON.parse(v.options.body).videos),[0,1,1]);
 for(const {url,options} of sent){
  assert.equal(url,origin+'/v1/activity');
  assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
  assert.deepEqual(Object.keys(JSON.parse(options.body)),['id','videos']);
  assert.ok(!options.body.includes(p));
 }
 assert.ok(!fs.readFileSync(cfg.file,'utf8').includes(p));
 assert.equal(new Set(sent.map(v=>JSON.parse(v.options.body).id)).size,1);
});
test('revocation aborts a pending send and late replies cannot restore consent',async t=>{
 const cfg=fixture(t);let release,signal;
 const client=analytics({...cfg,send:(url,options)=>{signal=options.signal;return new Promise(resolve=>{release=resolve})}});
 client.consent(true,origin);client.consent(false);
 assert.ok(signal.aborted);release({status:204});await wait(0);
 await client.activity();client.exported(randomUUID());
 assert.equal(fs.existsSync(cfg.file),false);assert.equal(client.status().enabled,false);
});
test('offline retries back off and send only the latest total',async t=>{
 const cfg=fixture(t),values=[];let now=0;
 const client=analytics({...cfg,now:()=>now,send:async(url,opt)=>{
  values.push(JSON.parse(opt.body).videos);
  if(!now)throw Error('offline');
  return {status:204};
 }});
 client.consent(true,origin);await wait(0);
 client.exported(randomUUID());client.exported(randomUUID());
 await client.activity();assert.deepEqual(values,[0]);
 now+=61000;await client.activity();assert.deepEqual(values,[0,2]);
 assert.equal(client.status().pending,false);
});
test('local receiver and client work end to end and keep counts private',async t=>{
 const cfg=fixture(t),file=cfg.file+'.sqlite';
 const db=openCounts(file),server=receiver(db);
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 try{
  const client=analytics({...cfg,env:{SUN_STUDIO_ANALYTICS_ORIGIN:base}});
  client.consent(true,base);await until(()=>!client.status().pending);
  const project=randomUUID();client.exported(project);client.exported(project);
  await until(()=>!client.status().pending);
  assert.deepEqual(db.report(),{installs:1,new_today:1,active_today:1,active_7_days:1,active_30_days:1,exported_projects:1});
  const url=base+'/v1/activity';
  const post=body=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await fetch(url)).status,404);
  assert.equal((await fetch(base+'/report')).status,404);
  assert.equal((await post({id:randomUUID(),videos:1,script:'secret'})).status,400);
  assert.equal((await post({id:randomUUID(),videos:-1})).status,400);
  assert.equal((await post({id:'bad',videos:2})).status,400);
  assert.equal((await post({message:'z'.repeat(300)})).status,413);
  assert.equal(db.report().installs,1);
 }finally{
  server.close();server.closeAllConnections();await once(server,'close');db.close();
 }
 const stored=JSON.parse(fs.readFileSync(cfg.file,'utf8'));
 assert.ok(!fs.readFileSync(file).includes(stored.id));
 const persisted=openCounts(file);
 try{assert.equal(persisted.report().exported_projects,1)}finally{persisted.close()}
});
test('rolling UTC activity windows, idempotent writes and delayed duplicates',()=>{
 const db=openCounts(':memory:'),id=randomUUID();
 try{
  db.record({id,videos:2},1);db.record({id,videos:2},1);db.record({id,videos:1},2);
  db.record({id:randomUUID(),videos:0},30);
  assert.deepEqual(db.report(31),{installs:2,new_today:0,active_today:0,active_7_days:1,active_30_days:2,exported_projects:2});
  assert.equal(db.report(32).active_30_days,1);
  assert.equal(db.report(37).active_7_days,0);
 }finally{db.close()}
});
