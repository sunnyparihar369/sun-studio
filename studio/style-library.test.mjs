import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {installStyles,styleLibrary} from './style-library.mjs';
import lock from './styles.lock.json' with {type:'json'};

function fixture(t){
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'sunny-styles-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const files={LICENSE:'Credits'};
  for(const [i,slug] of ['waves','clouds'].entries()){
    files['styles/'+slug+'/style.json']=JSON.stringify({en:slug,uses:['Film'],category_en:'Nature',num:i+1});
    files['styles/'+slug+'/STYLE.md']='Guide for '+slug;
    files['styles/'+slug+'/poster.jpg']='Preview for '+slug;
  }
  const hashes=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,createHash('sha256').update(v).digest('hex')]));
  const requests=[],messages=[];
  const options={
    managed:path.join(folder,'cache'),local:path.join(folder,'home'),override:'',hashes,
    request:async(url,init)=>{
      const prefix='https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/'+lock.revision+'/';
      assert.ok(url.startsWith(prefix));
      assert.equal(init.redirect,'error');
      const file=url.slice(prefix.length);
      assert.ok(Object.hasOwn(files,file));
      requests.push(file);
      return new Response(files[file]);
    },
    log:message=>messages.push(message)
  };
  return {options,files,requests,messages};
}

test('Pinned gallery contains 99 full styles, their licenses and no executable or demo files',()=>{
  assert.match(lock.revision,/^[a-f0-9]{40}$/);
  const entries=Object.keys(lock.files);
  assert.equal(entries.filter(p=>p.endsWith('/style.json')).length,99);
  for(const file of ['LICENSE','REUSE.toml','LICENSES/CC-BY-4.0.txt','LICENSES/CC-BY-NC-4.0.txt','LICENSES/MIT.txt'])
    assert.ok(lock.files[file]);
  for(const file of entries){
    assert.match(lock.files[file],/^[a-f0-9]{64}$/);
    assert.match(file,/^(LICENSE|REUSE\.toml|LICENSES\/[\w.-]+\.txt|styles\/[a-z0-9-]+\/(style\.json|STYLE\.md|poster\.jpg))$/);
    if(!file.startsWith('styles/'))continue;
    const slug=file.split('/')[1];
    assert.notEqual(slug,'original');
    for(const name of ['style.json','STYLE.md','poster.jpg'])assert.ok(lock.files['styles/'+slug+'/'+name]);
  }
});

test('First launch installs complete styles. Relaunch is offline and repairs only damaged files',async t=>{
  const {options,requests,files}=fixture(t);
  assert.equal(styleLibrary(options).catalogue.length,0);
  const installed=await installStyles(options);
  assert.deepEqual(installed.catalogue.map(s=>s.slug),['waves','clouds']);
  assert.equal(installed.guide('waves'),'Guide for waves');
  assert.equal(fs.readFileSync(installed.poster('clouds'),'utf8'),'Preview for clouds');
  assert.deepEqual(requests.sort(),Object.keys(files).sort());
  requests.length=0;
  await installStyles(options);
  assert.deepEqual(requests,[]);
  fs.writeFileSync(installed.poster('waves'),'damaged');
  assert.deepEqual(styleLibrary(options).catalogue.map(s=>s.slug),['clouds']);
  const repaired=await installStyles(options);
  assert.deepEqual(requests,['styles/waves/poster.jpg']);
  assert.equal(repaired.catalogue.length,2);
});

test('Bad downloads stay out of the catalogue and a retry resumes from verified files',async t=>{
  const {options,files,requests,messages}=fixture(t);
  const file='styles/clouds/STYLE.md',guide=files[file];
  files[file]='changed content';
  const partial=await installStyles(options);
  assert.deepEqual(partial.missing,[file]);
  assert.equal(fs.existsSync(path.join(options.managed,file)),false);
  assert.equal(partial.catalogue.length,1);
  assert.match(messages.at(-1),/resume/);
  requests.length=0;
  files[file]=guide;
  assert.equal((await installStyles(options)).catalogue.length,2);
  assert.deepEqual(requests,[file]);
});

test('An existing library wins. Setup fills gaps elsewhere and respects explicit overrides',async t=>{
  const {options,files,requests}=fixture(t);
  const root=path.join(options.local,'styles/waves');
  fs.mkdirSync(root,{recursive:true});
  for(const name of ['style.json','poster.jpg'])fs.writeFileSync(path.join(root,name),files['styles/waves/'+name]);
  fs.writeFileSync(path.join(root,'STYLE.md'),'Personal edit');
  const gallery=await installStyles(options);
  assert.equal(gallery.guide('waves'),'Personal edit');
  assert.equal(gallery.guide('clouds'),'Guide for clouds');
  assert.ok(requests.every(p=>!p.includes('/waves/')));
  requests.length=0;
  assert.equal((await installStyles({...options,override:options.local})).catalogue.length,1);
  assert.equal((await installStyles({...options,override:path.join(options.local,'empty')})).catalogue.length,0);
  assert.deepEqual(requests,[]);
});
