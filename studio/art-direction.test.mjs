import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {directionLimit,prepareArt} from './art-direction.mjs';
import {approvals,applyScript} from './flow.mjs';
import {reviewedDraft} from './reviewed-draft.mjs';

const palette={background:'#121212',ink:'#ececec',accent:'#f0f000'};
const direction='a'.repeat(3543);
const changes={title:'Draft',lines:[{caption:'Example',spoken:'Example'}],direction};

test('A 3,543-character direction survives generation and approval intact',()=>{
 for(const manual of [true,false]){
  const art=prepareArt({...palette,direction},manual);
  assert.equal(art.direction,direction);
  applyScript({scenes:[{}]},art,changes,true);
  assert.equal(art.direction,direction);
 }
 assert.throws(()=>prepareArt({...palette,direction:'  '},true),/no visual direction/);
 assert.throws(()=>prepareArt({...palette,direction,ink:'invalid'},true),/ink color/);
});

test('Excess direction stays editable at the same manual approval gate',async()=>{
 const long={...palette,direction:'x'.repeat(directionLimit+1)};
 assert.throws(()=>prepareArt(long,false),/automatic production limit/);
 const art=prepareArt(long,true),gates=approvals(),job={status:'running',id:'review'};
 const wait=gates.pause(job,'script',{direction:art.direction},edits=>applyScript({scenes:[{}]},art,edits,true));
 const request={id:job.id,token:job.review.token};
 assert.throws(()=>gates.approve({...request,edits:{...changes,direction:art.direction}}),/by 1 character/);
 assert.equal(job.review.direction,long.direction);
 assert.equal(job.review.token,request.token);
 gates.approve({...request,edits:{...changes,direction:art.direction.slice(1)}});
 await wait;
 assert.equal(art.direction.length,directionLimit);
});

test('Recovery restores reviewed text and art only before approval',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sun-draft-'));
 const id=randomUUID(),dir=path.join(root,id);
 fs.mkdirSync(dir);
 const save=(name,data)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(data));
 t.after(()=>{
  for(const file of ['treatment.json','live.json','agent-1.txt','episode.json'])if(fs.existsSync(path.join(dir,file)))fs.unlinkSync(path.join(dir,file));
  fs.rmdirSync(dir);fs.rmdirSync(root);
 });
 const data={spec:{duration:5,format:'9x16'},review:{ok:true},story:{question:'When?'},alternatives:[],
  scenes:[{narration:'Kab hoga?',speechText:'कब होगा?'},{narration:'Aaj shaam ko hum sab ek saath ise karenge.',speechText:'आज शाम को हम सब एक साथ इसे करेंगे।'}]};
 save('live.json',{topic:'Test topic',messages:[]});
 save('agent-1.txt',{...palette,direction});
 save('treatment.json',data);
 const result=reviewedDraft(root,{id,style:'original'});
 assert.deepEqual(result.data.scenes,data.scenes);
 assert.equal(result.options.brief,'Test topic');
 assert.equal(result.art.direction,direction);
 assert.throws(()=>reviewedDraft(root,{id:'../'}),/saved draft/);
 save('treatment.json',{...data,review:{ok:false}});
 assert.throws(()=>reviewedDraft(root,{id}),/reviewed script/);
 save('episode.json',{});
 assert.throws(()=>reviewedDraft(root,{id}),/already passed/);
});
