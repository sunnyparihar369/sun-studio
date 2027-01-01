import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {unzipSync} from 'fflate';
import {github,repo,readJSON} from './updates.mjs';

const maxZip=160*1024*1024,execute=promisify(execFile);
const stat=p=>fs.lstatSync(p,{throwIfNoEntry:false});
const ensure=(ok,message)=>{if(!ok)throw Error(message)};
export function safeName(name){
 const parts=name.split('/');
 ensure(!parts.some(part=>!part||/[. ]$|[\\:*?"<>|\x00-\x1f]|^(?:\.git|node_modules|__proto__|constructor|con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part))&&
  !/^(?:out|\.studio-tools|\.venv|studio\/dist)(?:\/|$)/i.test(name)&&
  !/^(?:\.env(?!\.example$)|youtube-client.*\.json|client_secret.*\.json|instagram-client.*\.json|meta-client.*\.json|\.npmrc)/i.test(name),
  'The release includes a protected or invalid file path.');
 return name;
}
function target(root,name){
 let file=root;
 for(const part of safeName(name).split('/')){
  file=path.join(file,part);
  ensure(!stat(file)?.isSymbolicLink(),'A symbolic link blocks the update at '+name);
 }
 return file;
}
export function unpack(bytes,folder,version){
 ensure(bytes.length<=maxZip,'Release archive too large.');
 let total=0,top;
 const names=new Set();
 const entries=unzipSync(bytes,{filter(entry){
  const [prefix,...parts]=entry.name.split('/');
  ensure(prefix&&(!top||top===prefix),'Unexpected release archive layout.');
  top=prefix;
  if(entry.name.endsWith('/'))return false;
  const name=safeName(parts.join('/')).toLowerCase();
  ensure(!names.has(name)&&names.size<12000&&(total+=entry.originalSize)<=512*1024*1024,'Release archive exceeds limits or repeats a path.');
  names.add(name);return true;
 }});
 const files=[];
 for(const [entry,data] of Object.entries(entries)){
  const name=entry.slice(top.length+1),file=target(folder,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data,{flag:'wx'});files.push(name);
 }
 const pkg=readJSON(path.join(folder,'package.json')),lock=readJSON(path.join(folder,'package-lock.json'));
 ensure(pkg.name==='sun-studio'&&pkg.version===version&&lock.version===version&&files.includes('studio/server.mjs')&&files.includes('studio/app.jsx'),
  'Release files do not match Sun Studio '+version+'. No changes applied.');
 return files;
}
async function archive(commit){
 const response=await fetch('https://codeload.github.com/'+repo+'/zip/'+commit,{redirect:'error',signal:AbortSignal.timeout(180000)});
 ensure(response.ok&&response.body,'GitHub could not provide the release archive.');
 const chunks=[];let size=0;
 for await(const chunk of response.body){
  ensure((size+=chunk.length)<=maxZip,'Release download too large.');
  chunks.push(chunk);
 }
 return Buffer.concat(chunks);
}
async function resolveTag(version){
 const data=await github('/commits/v'+version);
 ensure(/^[a-f0-9]{40}$/.test(data?.sha),'GitHub could not verify the release commit.');
 return data.sha;
}
function git(root,...args){
 try{return execFileSync('git',['-c','core.hooksPath='+path.join(root,'out','updates','no-hooks'),...args],
  {cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'},
   maxBuffer:maxZip,timeout:180000})}
 catch{throw Error('Git could not complete '+args[0]+'. Check the repository and your connection.')}
}
const text=(root,...args)=>git(root,...args).toString().trim();
export function checkGit(root){
 ensure(text(root,'rev-parse','--show-prefix')===''&&text(root,'branch','--show-current')==='main',
  'Switch to the main branch in the Sun Studio folder before updating.');
 ensure(!text(root,'status','--porcelain','--untracked-files=no'),'Local edits detected. Save your changes separately before updating. Studio will not overwrite them.');
 for(const state of ['MERGE_HEAD','CHERRY_PICK_HEAD','rebase-merge','rebase-apply','BISECT_LOG']){
  ensure(!fs.existsSync(path.join(root,'.git',state)),'Finish the current Git operation first.');
 }
 return text(root,'rev-parse','HEAD');
}
function gitChanges(root,oldCommit,commit){
 ensure(checkGit(root)===oldCommit,'The Git checkout changed. Check for updates again.');
 ensure(text(root,'merge-base',oldCommit,commit)===oldCommit,'This release cannot fast-forward your local branch. Merge your work manually.');
 const names=text(root,'diff','--name-only','--no-renames','-z',oldCommit,commit).split('\0').filter(Boolean);
 for(const name of names)target(root,name);
 for(const name of text(root,'diff','--diff-filter=A','--no-renames','--name-only','-z',oldCommit,commit).split('\0').filter(Boolean)){
  ensure(!stat(target(root,name)),'An existing local file blocks this update: '+name);
 }
 ensure(!/^(120000|160000) /m.test(text(root,'ls-tree','-r',commit)),'Unexpected link or submodule in this release.');
}

// For a ZIP, compare each changed file against the original release. Files
// outside that release never become candidates for removal or replacement.
export function zipChanges(root,before,after,oldFiles,newFiles){
 const old=new Set(oldFiles),next=new Set(newFiles),changes=[];
 for(const name of new Set([...old,...next])){
  const prior=old.has(name)?fs.readFileSync(target(before,name)):null;
  const fresh=next.has(name)?fs.readFileSync(target(after,name)):null;
  if(prior&&fresh&&prior.equals(fresh))continue;
  const file=target(root,name),existing=stat(file);
  ensure(prior?existing?.isFile()&&fs.readFileSync(file).equals(prior):!existing,'Local changes at '+name+'. Studio will not overwrite them.');
  changes.push({name,prior:!!prior,fresh:!!fresh});
 }
 return changes;
}
export function applyFiles(plan,undo){
 const {root,stage,before,backup,oldFiles,newFiles,oldCommit,commit}=plan;
 if(oldCommit){
  gitChanges(root,oldCommit,commit);
  git(root,'merge','--ff-only','--no-overwrite-ignore',commit);
  undo.push(()=>{
   ensure(checkGit(root)===commit,'The checkout changed during restart. The original commit is '+oldCommit);
   git(root,'reset','--keep',oldCommit);
  });
 }else{
  for(const {name,prior,fresh} of zipChanges(root,before,stage,oldFiles,newFiles)){
   const file=target(root,name),copy=target(backup,name);
   if(prior){
    fs.mkdirSync(path.dirname(copy),{recursive:true});
    fs.renameSync(file,copy);
    undo.push(()=>{ensure(!stat(file),'A file changed during rollback.');fs.renameSync(copy,file)});
   }
   if(fresh){
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.copyFileSync(target(stage,name),file,fs.constants.COPYFILE_EXCL);
    undo.push(()=>{
     ensure(fs.readFileSync(file).equals(fs.readFileSync(target(stage,name))),'File changed during restart: '+name);
     fs.unlinkSync(file);
    });
   }
  }
 }
 const modules=path.join(root,'node_modules'),previous=path.join(backup,'node_modules');
 ensure(stat(modules)?.isDirectory()&&stat(path.join(stage,'node_modules'))?.isDirectory(),'Missing or linked dependency folder.');
 fs.mkdirSync(backup,{recursive:true});
 fs.renameSync(modules,previous);
 undo.push(()=>fs.renameSync(previous,modules));
 fs.renameSync(path.join(stage,'node_modules'),modules);
 undo.push(()=>fs.renameSync(modules,path.join(stage,'node_modules')));
}
export async function activate(plan,launch){
 const undo=[];
 try{
  applyFiles(plan,undo);
  await launch(plan.version);
 }catch(error){
  const errors=[];
  for(const restore of undo.reverse())try{restore()}catch(e){errors.push(e)}
  if(errors.length)throw Error('Recovery needs attention. Keep the backup at '+plan.backup+'. '+errors[0].message);
  await launch(plan.current);
  return {failed:true,message:'Update cancelled. Restored v'+plan.current+'. '+error.message};
 }
 return {failed:false,message:'Sun Studio updated to v'+plan.version+'.'};
}
async function install(stage){
 const options={cwd:stage,windowsHide:true,timeout:600000,maxBuffer:4*1024*1024};
 const args=['ci','--ignore-scripts','--include=dev','--no-audit','--no-fund'];
 try{
  if(process.platform==='win32')await execute('cmd.exe',['/d','/c','npm.cmd',...args],options);
  else await execute('npm',args,options);
 }catch{throw Error('Could not install dependencies in the staging folder. Check npm, disk space and connectivity.')}
 try{
  await execute(process.execPath,['--check','studio/server.mjs'],options);
  await execute(process.execPath,['--input-type=module','-e',
   "import {build} from 'esbuild'; await build({entryPoints:['studio/app.jsx'],bundle:true,write:false,outdir:'studio/dist',loader:{'.woff2':'file'}})"],options);
 }catch{throw Error('The downloaded Studio failed its build check. Your installation is unchanged.')}
}
export async function prepare(root,work,current,version,progress){
 const stage=path.join(work,'stage'),before=path.join(work,'before'),backup=path.join(work,'backup');
 const plan={root,stage,before,backup,current,version};
 ensure(stat(path.join(root,'node_modules'))?.isDirectory(),'Cannot update a linked dependency folder.');
 const repoDir=stat(path.join(root,'.git'));
 if(repoDir){
  ensure(repoDir.isDirectory(),'Use Git to update this linked working tree.');
  plan.oldCommit=checkGit(root);
 }
 progress('Verifying the official release');
 const commit=await resolveTag(version);
 progress('Downloading v'+version);
 if(repoDir){
  git(root,'fetch','--no-tags','--no-recurse-submodules','https://github.com/'+repo+'.git','refs/tags/v'+version);
  ensure(text(root,'rev-parse','FETCH_HEAD^{commit}')===commit,'The release tag changed. Check again.');
  gitChanges(root,plan.oldCommit,commit);
  plan.commit=commit;
  unpack(git(root,'archive','--format=zip','--prefix=studio/',commit),stage,version);
 }else{
  plan.newFiles=unpack(await archive(commit),stage,version);
  progress('Checking for local changes');
  plan.oldFiles=unpack(await archive(await resolveTag(current)),before,current);
  zipChanges(root,before,stage,plan.oldFiles,plan.newFiles);
 }
 progress('Installing and testing in a separate folder');
 await install(stage);
 return plan;
}
