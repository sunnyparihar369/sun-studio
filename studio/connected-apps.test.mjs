import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {updatedApps,setupApp,metaApp} from './connected-apps.mjs';
import {account} from './channel.mjs';
const client={platform:'youtube',id:'google-test.apps.googleusercontent.com',secret:'fake-secret-123'};
const meta={platform:'instagram',id:'1000000000',configId:'123456789',secret:'demo-secret-123'};
test('Guided setup rejects malformed credentials and unknown platforms',()=>{
 for(const bad of [{...client,id:'wrong'}, {...client,secret:''}, {...meta,id:'abc'}, {...meta,configId:'a?b'}, {...meta,platform:'other'}]){
  assert.throws(()=>updatedApps({google:[]},bad,()=>assert.fail('invalid input reached storage')),/client|Meta/);
 }
});
test('Changing one setup preserves other clients and stores only sealed secrets',()=>{
 const seal=value=>'protected-'+value.length;
 let data=updatedApps({google:[]},client,seal);
 data=updatedApps(data,meta,seal);
 data=updatedApps(data,{...client,id:'second.apps.googleusercontent.com'},seal);
 data=updatedApps(data,{...client,secret:'updated-1'},seal);
 assert.equal(data.google.length,2);
 assert.equal(data.google[0].encrypted,seal('updated-1'));
 assert.equal(data.meta.configId,meta.configId);
 assert.ok(!JSON.stringify(data).includes('secret'));
});
test('Windows setup round trip keeps secrets out of the browser response and preserves existing accounts',{skip:process.platform!=='win32'},()=>{
 const cwd=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sunny-check-'));
 try{
  process.chdir(tmp);
  fs.mkdirSync('out/account',{recursive:true});
  const legacy=JSON.stringify({channel:{name:'Example',id:'UC_legacy'},token:'old-token'});
  fs.writeFileSync('out/account/youtube.json',legacy);
  setupApp(client);setupApp(meta);
  const state=account();
  assert.equal(state.channel.name,'Example');assert.equal(state.meta.configured,true);
  assert.equal(state.clients[0].id,client.id);
  assert.equal(metaApp({},true).META_APP_SECRET,meta.secret);
  const stored=fs.readFileSync('out/account/connected-apps.json','utf8');
  for(const secret of [meta.secret,client.secret,'old-token']){
   assert.ok(!stored.includes(secret));assert.ok(!JSON.stringify(state).includes(secret));
  }
  assert.equal(fs.readFileSync('out/account/youtube.json','utf8'),legacy);
 }finally{process.chdir(cwd);fs.rmSync(tmp,{recursive:true,force:true})}
});
