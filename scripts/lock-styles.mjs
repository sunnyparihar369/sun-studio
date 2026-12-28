// Maintainer tool. Use a reviewed Lemo checkout, never a moving branch at install time.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const cwd=process.argv[2];
assert(cwd,'Pass the path to a local lemo-opuscar checkout.');
function git(args,input){
  return execFileSync('git',args,{cwd,input,windowsHide:true,maxBuffer:64*1024*1024});
}
const revision=git(['rev-parse','HEAD']).toString().trim();
const paths=git(['ls-tree','-r','--name-only',revision,'--','LICENSE','LICENSES','REUSE.toml','styles'])
  .toString().split('\n').filter(p=>/^(LICENSE|LICENSES\/[\w.-]+\.txt|REUSE\.toml|styles\/[a-z0-9-]+\/(style\.json|STYLE\.md|poster\.jpg))$/.test(p));
const names=paths.filter(p=>p.endsWith('/style.json'));
assert.equal(names.length,99,'Review the style count before updating this snapshot.');
for(const file of names)for(const sibling of ['STYLE.md','poster.jpg'])
  assert(paths.includes(file.replace('style.json',sibling)),file+' is missing '+sibling);
// Hash committed bytes. The working tree may have CRLF line endings or local edits.
const input=paths.map(p=>revision+':'+p+'\n').join('');
const blobs=git(['cat-file','--batch'],input);
let offset=0;
const files={};
for(const path of paths){
  const end=blobs.indexOf(10,offset);
  const [,type,size]=blobs.toString('utf8',offset,end).split(' ');
  assert(type==='blob'&&Number(size)>0,path);
  const content=blobs.subarray(end+1,end+1+Number(size));
  files[path]=createHash('sha256').update(content).digest('hex');
  offset=end+2+Number(size);
}
writeFileSync(new URL('../studio/styles.lock.json',import.meta.url),JSON.stringify({revision,files},null,2)+'\n');
console.log('Pinned',names.length,'styles from',revision);
