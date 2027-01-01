import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inspectGLB} from '../src/model-file.mjs';

const path=process.argv[2];
if(!path)throw Error('Usage: node scripts/import-model.mjs path/to/character.glb');
const bytes=readFileSync(path);
const doc=inspectGLB(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const id=createHash('sha256').update(bytes).digest('hex');
mkdirSync('public/models',{recursive:true});
writeFileSync('public/models/'+id+'.glb',bytes);
console.log(JSON.stringify({id,skins:doc.skins?.length??0,clips:doc.animations?.map((a,index)=>({index,name:a.name})),
 morphs:doc.meshes.map(m=>m.extras?.targetNames||m.primitives[0].targets?.length||0),code:'model("'+id+'",0,seconds);'},null,2));
