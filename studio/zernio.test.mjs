import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {chooseDestinations,receiptPath,receipts} from './destinations.mjs';
import {discoverZernio,zernioStore,zernioApi,freeAllowance,sendZernio,refreshZernio,assertSchedule} from './zernio.mjs';
import {autoSettings} from './flow.mjs';
import {save} from './research.mjs';

const billing={plan:{paid:false},status:{hasAccess:true,suspended:false,autoUpgradeEnabled:false,openInvoiceUrl:null},balance:null};
const usage={connectedAccounts:2,profiles:null,limits:{uploadsPerPeriod:null},currentPeriod:{uploads:null}};
const yt={id:'account1',platform:'youtube',username:'Channel',platformUserId:'UC_5',isActive:true,isEnabled:true,status:'connected',needsReconnection:false,platformStatus:'active'};
const ig={...yt,id:'account2',platform:'instagram',platformUserId:'56789',username:'sunny'};
const seed=()=>({'/billing':structuredClone(billing),'/usage':structuredClone(usage),'/accounts':{data:[yt,ig],pagination:{hasMore:false,nextCursor:null}}});
const fakeKey='local-fixture-'+String(1234);
function fixture(t){
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'sunny-zernio-'))+'/';
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const file=folder+'video.mp4',cover=folder+'cover.jpg';
  fs.writeFileSync(file,'test video');fs.writeFileSync(cover,'test cover');
  const sealed=new Map();
  const protect=(value,open)=>{
    if(open){assert.ok(sealed.has(value));return sealed.get(value)}
    const id='sealed-'+sealed.size;sealed.set(id,value);return id;
  };
  const schema=seed();
  const response=(leg,extra={})=>({id:'post_123',status:leg==='published'?'published':'processing',
    platforms:[{status:leg,platform:yt.platform,accountId:yt.id,platformPostId:leg==='published'?'video_123':null}],...extra});
  const requests=[],posts=[],uploads=[];
  const backend={schema,requests,posts,uploads,response,create:()=>response('pending'),get:()=>response('published')};
  async function request(raw,opts){
    const uri=new URL(raw);
    assert.equal(opts.redirect,'error');
    if(uri.hostname==='uploads.zernio.com'){
      assert.equal(opts.method,'PUT');assert.equal(opts.headers.Authorization,undefined);
      uploads.push(await opts.body.text());
      return new Response(null,{status:200});
    }
    assert.equal(uri.origin,'https://api.zernio.com');
    assert.equal(opts.headers.Authorization,'Bearer '+fakeKey);
    const op=uri.pathname.replace(/^\/v2/,'');
    requests.push(op);
    if(backend.forbidden===op)return Response.json({message:fakeKey},{status:403});
    if(schema[op])return Response.json(schema[op]);
    if(op==='/media/uploads'){
      assert.ok(opts.headers['Idempotency-Key']);
      const {filename}=JSON.parse(opts.body);
      return Response.json({id:filename,uploadUrl:backend.uploadUrl||'https://uploads.zernio.com/'+filename+'?signature=fixture'});
    }
    if(op.endsWith('/complete')){
      const id=op.split('/')[3];
      return Response.json({id,status:'completed',url:'https://media.zernio.com/temp/'+id});
    }
    if(op==='/posts'){
      posts.push({id:opts.headers['Idempotency-Key'],body:JSON.parse(opts.body)});
      return Response.json(backend.create(),{status:202});
    }
    if(op==='/posts/post_123')return Response.json(backend.get());
    throw Error('Unexpected endpoint');
  }
  const store=zernioStore({file:folder+'settings.json',protect,request});
  async function setup(index=0){
    await store.sync(fakeKey);
    const dest=store.status().destinations[index];
    const record={channelId:dest.id,provider:'zernio',...(index?{caption:'An evening in Goa'}:{})};
    const data={snippet:{title:'Film',description:'A film',categoryId:'24',tags:['cat'],defaultLanguage:'en'},status:{privacyStatus:'private',selfDeclaredMadeForKids:false,containsSyntheticMedia:true}};
    return {request,protect,record,dest,file,data,cover:index?null:cover,auth:await store.authorize(dest),
      progress:()=>{},pause:async()=>{},guard:()=>{},commit:()=>save(receiptPath(folder,dest),record)};
  }
  return {...{folder,store,setup},backend};
}

test('Quick Connect imports existing channels only, locks the key, refreshes and forgets locally',async t=>{
  const {store,backend,folder}=fixture(t);
  await store.sync(fakeKey);
  const status=store.status();
  assert.equal(status.destinations.length,2);
  assert.equal(status.destinations[1].name,'@sunny');
  assert.equal(status.destinations[0].id,'UC_5');
  assert.ok(!JSON.stringify(status).includes('sealed-'));
  assert.ok(!fs.readFileSync(folder+'settings.json','utf8').includes(fakeKey));
  backend.schema['/accounts'].data=[yt,{...ig,needsReconnection:true}];
  await store.sync();
  assert.equal(store.status().destinations.length,1);
  await assert.rejects(store.authorize(status.destinations[1]),/Reconnect/);
  store.disconnect();assert.equal(store.status().configured,false);
  assert.ok(backend.requests.every(r=>['/usage','/billing','/accounts'].includes(r)));
});

test('Paid, unclear, excessive and exhausted usage are blocked before any write',async t=>{
  for(const bad of [{...billing,plan:{paid:true}},{...billing,balance:{accruedThisPeriod:{amountMinor:1}}},
    {...billing,status:{...billing.status,autoUpgradeEnabled:true}},{}])assert.throws(()=>freeAllowance(bad,usage));
  for(const bad of [{...usage,connectedAccounts:3},{...usage,profiles:[]},{...usage,limits:{uploadsPerPeriod:10},currentPeriod:{uploads:10}},{}])
    assert.throws(()=>freeAllowance(billing,bad));
  const {store,backend}=fixture(t);
  await store.sync(fakeKey);
  backend.schema['/usage'].connectedAccounts=3;
  await assert.rejects(store.authorize(store.status().destinations[0]),/two/);
  await store.sync(fakeKey);
  assert.match(store.status().publishingIssue,/two/);
  assert.ok(store.status().destinations.every(d=>d.readOnly));
  assert.equal(backend.posts.length+backend.uploads.length,0);
});

test('Read-only imports explain each billing block without exposing provider details',async t=>{
  const {store,backend,folder}=fixture(t);
  for(const [status,reason] of [
    [{suspended:true,hasAccess:false},/suspended/],
    [{openInvoiceUrl:'https://example.org/'+fakeKey},/open invoice/],
    [{hasAccess:false},/no access/],
    [{autoUpgradeEnabled:true},/Automatic upgrades are on/],
    [{autoUpgradeEnabled:null},/could not verify that automatic/],
    [{suspended:null},/verify workspace access/]
  ]){
    backend.schema['/billing'].status={...billing.status,...status};
    await store.sync(fakeKey);
    const snapshot=store.status(),[dest]=snapshot.destinations;
    assert.equal(snapshot.configured,true);
    assert.match(snapshot.publishingIssue,reason);
    assert.equal(dest.readOnly,true);
    assert.throws(()=>chooseDestinations([dest.key],snapshot.destinations,false),/paused/);
    await assert.rejects(store.authorize(dest),reason);
    assert.ok(!JSON.stringify(snapshot).includes(fakeKey));
    assert.ok(!fs.readFileSync(folder+'settings.json','utf8').includes(fakeKey));
  }
  assert.ok(backend.requests.every(r=>['/usage','/billing','/accounts'].includes(r)));
  const dest=store.status().destinations[0];
  assert.equal((await store.readPost(dest)('/posts/post_123')).id,'post_123');
  assert.throws(()=>store.readPost(dest)('/media/uploads'),/existing/);
  backend.schema['/billing']=billing;
  await store.sync();
  assert.equal(store.status().publishingIssue,null);
  assert.equal(store.status().destinations[0].readOnly,false);
  await store.authorize(dest);
});

test('Usage-based paid flag needs verified recurring free credit, zero costs and full workspace usage',async t=>{
  const {store,backend}=fixture(t);
  backend.schema['/billing']={...billing,billingSystem:'metronome',plan:{usageBased:true,paid:true},
    balance:{accruedThisPeriod:{amountMinor:0,currency:'USD'}}};
  backend.schema['/usage'].usageBased=true;
  const credits=backend.schema['/billing/credits']={oneTimeCreditRemaining:{amountMinor:500,currency:'USD'}};
  await store.sync(fakeKey);
  assert.match(store.status().publishingIssue,/verify the monthly free credit/);
  credits.recurringCreditRemaining={amountMinor:0,currency:'USD'};
  await store.sync();
  assert.match(store.status().publishingIssue,/no monthly free credit/);
  credits.recurringCreditRemaining.amountMinor=840;
  await store.sync();
  const {publishingIssue,destinations}=store.status();
  assert.equal(publishingIssue,null);
  const auth=await store.authorize(destinations[0]);
  backend.forbidden='/billing/credits';
  await assert.rejects(auth.verify(),/verify the monthly/);
  backend.forbidden=null;
  backend.schema['/usage'].profile={};
  await assert.rejects(auth.verify(),/workspace-wide/);
  backend.schema['/usage'].profile=null;
  backend.schema['/billing'].balance.accruedThisPeriod.amountMinor=1;
  await assert.rejects(auth.verify(),/reports charges/);
  backend.schema['/billing'].balance=null;
  await assert.rejects(auth.verify(),/zero accrued/);
  assert.equal(backend.posts.length+backend.uploads.length,0);
});

test('Accounts permission is required, unavailable billing or usage allows read-only import only',async t=>{
  const {store,backend}=fixture(t);
  backend.forbidden='/accounts';
  await assert.rejects(store.sync(fakeKey),/permissions/);
  assert.equal(store.status().configured,false);
  for(const op of ['/billing','/usage']){
    backend.forbidden=op;
    await store.sync(fakeKey);
    const status=store.status();
    assert.match(status.publishingIssue,new RegExp('could not read '+op.slice(1)));
    assert.ok(!JSON.stringify(status).includes(fakeKey));
    await assert.rejects(store.authorize(status.destinations[0]),/could not read/);
  }
  assert.equal(backend.posts.length+backend.uploads.length,0);
});

test('Transport errors never echo a key, signed link or a provider response',async()=>{
  for(const request of [async()=>Response.json({error:fakeKey},{status:403}),async()=>{throw Error(fakeKey)}]){
    await assert.rejects(zernioApi(fakeKey,request)('/billing'),e=>!String(e).includes(fakeKey));
  }
  await assert.rejects(discoverZernio(async op=>op.startsWith('/accounts')?{data:[],pagination:{hasMore:true}}:seed()[op]),/verify all/);
});

test('Direct and Zernio cannot duplicate a channel, and consent is required in both modes',async t=>{
  const {store}=fixture(t);
  await store.sync(fakeKey);
  const [youtube,instagram]=store.status().destinations;
  const direct={...youtube,key:'youtube:'+youtube.id,provider:undefined};
  const available=[youtube,instagram,direct];
  assert.throws(()=>chooseDestinations([direct.key,youtube.key],available,false),/either/);
  assert.equal(receiptPath('',direct),receiptPath('',youtube));
  assert.throws(()=>chooseDestinations([instagram.key],available,false),/Confirm/);
  const body={action:'autopilot',startOne:true,destinations:[youtube.key,instagram.key],instagramNow:true,privacy:'private',voice:'svc-test',kids:'no',synthetic:'yes',format:'16x9'};
  assert.equal(autoSettings(body,available,{agentReady:true,sarvam:true}).channelId,youtube.id);
  assert.throws(()=>autoSettings({...body,instagramNow:false},available,{agentReady:true,sarvam:true}),/Confirm/);
});

test('YouTube uploads the local MP4 and cover, honors private visibility and disclosures, waits for delivery',async t=>{
  const {setup,backend,folder}=fixture(t);
  const args=await setup();
  assert.equal(await sendZernio(args),'video_123');
  assert.deepEqual(backend.uploads,['test video','test cover']);
  assert.equal(backend.posts.length,1);
  const post=backend.posts[0].body;
  assert.equal(post.publishNow,true);
  assert.equal(post.platforms[0].platformOptions.visibility,'private');
  assert.equal(post.platforms[0].platformOptions.containsSyntheticMedia,true);
  assert.equal(post.platforms[0].platformOptions.madeForKids,false);
  assert.equal(post.platforms[0].platformOptions.thumbnailUrl,'https://media.zernio.com/temp/cover.jpg');
  assert.equal(post.content,'A film');
  assert.equal(args.record.complete,true);
  assert.ok(!JSON.stringify(receipts(folder,[args.dest])).includes('zernio.com/temp'));
  assert.ok(backend.requests.includes('/posts/post_123'));
});

test('Reels schedule separately, acknowledge the exact time and reconcile with a read only',async t=>{
  const {backend,setup}=fixture(t);
  const args=await setup(1);
  args.scheduledFor=new Date(Date.now()+3600000).toISOString();
  const leg={accountId:ig.id,platform:'instagram',status:'pending'};
  backend.create=()=>({id:'post_123',status:'scheduled',scheduledFor:args.scheduledFor,platforms:[leg]});
  await sendZernio(args);
  const {body}=backend.posts[0];
  assert.equal(body.scheduledFor,args.scheduledFor);
  assert.equal(body.publishNow,undefined);
  assert.equal(body.content,'An evening in Goa');
  assert.deepEqual(body.platforms[0].platformOptions,{shareToFeed:true});
  assert.equal(args.record.complete,true);
  backend.get=()=>({id:'post_123',platforms:[{...leg,status:'published'}]});
  await refreshZernio({...args,call:args.auth.call});
  assert.equal(args.record.zernio.scheduledFor,undefined);
  assert.equal(backend.posts.length,1);
  assert.throws(()=>assertSchedule('2020-01-01T00:00:00Z'),/missed/);
});

test('Lost create response reuses encrypted payload and same idempotency key without another upload',async t=>{
  const {backend,setup}=fixture(t);
  const args=await setup();
  backend.create=()=>{throw Error('connection lost')};
  await assert.rejects(sendZernio(args),/reach Zernio/);
  assert.ok(!JSON.stringify(args.record).includes('media.zernio.com'));
  backend.create=()=>backend.response('published');
  await sendZernio(args);
  assert.ok(backend.posts[0].id);assert.deepEqual(backend.posts[0],backend.posts[1]);
  assert.equal(backend.uploads.length,2);
});

test('Rechecking processing, failed and mismatched destinations cannot create a new post',async t=>{
  const {backend,setup}=fixture(t);
  const args=await setup();
  backend.get=()=>backend.response('pending');
  await assert.rejects(sendZernio(args),/still processing/);
  backend.get=()=>backend.response('failed');
  await assert.rejects(sendZernio(args),/failed or cancelled/);
  backend.get=()=>({id:'post_123',platforms:[{status:'published',accountId:ig.id,platform:'instagram'}]});
  await assert.rejects(refreshZernio({...args,call:args.auth.call}),/selected/);
  assert.equal(backend.posts.length,1);assert.equal(args.record.complete,false);
});

test('A missed schedule, changed allowance or an unexpected media host stops submission',async t=>{
  const {backend,setup}=fixture(t);
  const args=await setup();
  await assert.rejects(sendZernio({...args,scheduledFor:'invalid'}),/missed/);
  backend.uploadUrl='https://example.org/upload';
  await assert.rejects(sendZernio(await setup()),/unexpected media host/);
  assert.equal(backend.uploads.length,0);
  backend.uploadUrl=null;
  const other=await setup();
  backend.schema['/billing'].plan.paid=true;
  await assert.rejects(sendZernio(other),/paid subscription/);
  assert.equal(backend.posts.length,0);
});
