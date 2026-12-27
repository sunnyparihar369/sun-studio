// Optional offline interchange for small, programmatically modelled props and rigs.
// Only emits editable mesh commands. No image, URL, shader or script passes through.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
function check(value,message){if(!value)throw Error(message)}
function validateGlb(buf){
 check(buf.byteLength>=28&&buf.byteLength<=8*1024*1024&&buf.subarray(0,4).toString()==='glTF'&&
  buf.readUInt32LE(4)===2&&buf.readUInt32LE(8)===buf.length&&buf.subarray(16,20).toString()==='JSON','Supply a GLB 2.0 file up to 8 MB.');
 const end=20+buf.readUInt32LE(12);
 const gltf=JSON.parse(buf.subarray(20,end).toString('utf8'));
 check(buf.subarray(end+4,end+8).toString()==='BIN\0'&&end+8+buf.readUInt32LE(end)===buf.length,'Use a single embedded binary buffer.');
 check(gltf.buffers?.length===1&&gltf.buffers[0].uri===undefined&&!gltf.images?.length&&!gltf.textures?.length&&
  !gltf.extensionsRequired?.length,'Export plain geometry with embedded data and solid colors only.');
 check(gltf.accessors?.every(a=>Number.isInteger(a.count)&&a.count>=0&&a.count<=100000&&!a.sparse)&&
  gltf.nodes?.length<=500&&gltf.meshes?.length<=100,'Simplify the assembly and use dense vertex data.');
}
const round=n=>{check(Number.isFinite(n)&&Math.abs(n)<=999,'Check model scale or transform.');return Math.round(n*1000)/1000};
export async function toProgram(buf,samples=8){
 validateGlb(buf);
 check(Number.isInteger(samples)&&samples>=2&&samples<=30,'Choose 2–30 pose samples.');
 const {scene,animations}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
 const clip=animations[0];
 const mixer=new T.AnimationMixer(scene);
 if(clip){
  const action=mixer.clipAction(clip);
  action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
 }else samples=1;
 const items=[];let triangles=0;
 scene.traverseVisible(m=>{
  if(!m.isMesh)return;
  const g=m.geometry,n=g.index?.count??g.attributes.position.count;
  triangles+=n/3;
  check(!m.isInstancedMesh&&!Array.isArray(m.material)&&Number.isInteger(triangles)&&triangles<=1500,'Export separate triangle meshes with up to 1,500 triangles total.');
  const faces=Array.from({length:n},(_,i)=>g.index?g.index.getX(i):i);
  items.push({m,faces,color:'#'+m.material.color.getHexString(),poses:[]});
 });
 check(items.length>0&&items.length<540,'Choose a visible mesh assembly.');
 const point=new T.Vector3(),bounds=new T.Box3();
 for(let i=0;i<samples;i++){
  if(clip)mixer.setTime(i*clip.duration/(samples-1));
  scene.updateMatrixWorld(true);
  for(const {m,faces,poses} of items){
   if(m.isSkinnedMesh)m.skeleton.update();
   const pose=[];
   for(let j=0;j<m.geometry.attributes.position.count;j++){
    m.getVertexPosition(j,point).applyMatrix4(m.matrixWorld);
    bounds.expandByPoint(point);pose.push(point.toArray().map(round));
   }
   check(faces.every(j=>j<pose.length),'Invalid mesh indices.');
   poses.push(pose);
  }
 }
 const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3()).length();
 check(size>.001&&size<200,'Normalize the object to metres before importing.');
 const header='camera(0,.25*'+round(size)+','+round(size*1.95)+',0,0,0,W<H?57:42);\n'+
  "sky('#263647','#b7afaa',1.55); light(4,6,3,'#fff5df',2,'sun');\n"+
  'begin(0,0,0,0,'+(clip?'0':'t*PI*2')+',0);begin('+center.toArray().map(n=>-round(n)).join(',')+');\n';
 const program=header+
  'function part(faces,poses,color){\n const p=t*(poses.length-1),i=Math.floor(p),a=poses[i],b=poses[i+1]||a;\n'+
  ' mesh(faces.flatMap(j=>a[j].map((x,k)=>mix(x,b[j][k],p-i))),color);\n}\n'+
  items.map(({faces,poses,color})=>'part('+[faces,poses,color].map(v=>JSON.stringify(v)).join(',')+');').join('\n')+'\nend();end();';
 check(program.length<=24000,'This shot exceeds 24,000 characters. Use fewer vertices or pose samples.');
 return program;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,file,dest,count]=process.argv;
 check(file&&dest&&dest.endsWith('.txt'),'Use node scripts/geometry.mjs input.glb new-shot.txt [samples]');
 const code=await toProgram(readFileSync(file),count?Number(count):8);
 writeFileSync(dest,code,{flag:'wx'});console.log('Saved '+code.length+' characters of spatial shot code.');
}
