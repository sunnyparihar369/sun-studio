import {AnimationMixer,Group,LoadingManager} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {inspectGLB,modelIds} from './model-file.mjs';

export function modelLibrary(){
 const sources=new Map(),slots=[];
 let dead=false;
 function release(gltf){
  const resources=new Set();
  for(const scene of gltf.scenes)scene.traverse(obj=>{
   if(obj.geometry)resources.add(obj.geometry);
   if(obj.skeleton)resources.add(obj.skeleton);
   for(const mat of [obj.material].flat().filter(Boolean)){
    resources.add(mat);
    for(const t of Object.values(mat))if(t?.isTexture)resources.add(t);
   }
  });
  for(const resource of resources){resource.dispose();resource.image?.close?.()}
 }
 async function load(track,read){
  const ids=modelIds(track);
  for(const id of ids){
   if(dead||sources.has(id))continue;
   const bytes=await read(id);
   inspectGLB(bytes);
   const manager=new LoadingManager();
   manager.setURLModifier(url=>{
    if(!url.startsWith('blob:'))throw Error('Expected an embedded texture');
    return url;
   });
   const gltf=await new GLTFLoader(manager).parseAsync(bytes,'');
   if(dead){release(gltf);return}
   if(sources.has(id))release(gltf);else sources.set(id,gltf);
  }
 }
 function detach(slot){
  if(!slot)return;
  slot.group.removeFromParent();
  slot.mixer.stopAllAction();
  slot.mixer.uncacheRoot(slot.root);
  slot.root.traverse(o=>o.skeleton?.dispose());
 }
 function draw(parent,index,id,clip,time,weights){
  const gltf=sources.get(id);
  if(!gltf)throw Error('Load the imported GLB before playback');
  let slot=slots[index];
  if(slot?.id!==id){
   detach(slot);
   const root=clone(gltf.scene),group=new Group(),morphs=[];
   root.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    if(o.isSkinnedMesh||o.morphTargetInfluences)o.frustumCulled=false;
    if(o.morphTargetInfluences)morphs.push([o,o.morphTargetInfluences.slice()]);
   });
   group.add(root);
   slot=slots[index]={root,group,mixer:new AnimationMixer(root),id,morphs};
  }
  const {group,mixer,morphs}=slot;
  // Always return to bind values before absolute-time evaluation for random seeks.
  mixer.stopAllAction();
  for(const [mesh,base] of morphs)base.forEach((v,i)=>mesh.morphTargetInfluences[i]=v);
  if(clip>=0&&gltf.animations.length){
   const action=gltf.animations[clip];
   if(!action)throw Error('Unknown animation clip '+clip);
   mixer.clipAction(action).reset().play();
   mixer.setTime(time);
  }
  for(const [mesh,base] of morphs)weights.forEach((v,i)=>{if(i<base.length)mesh.morphTargetInfluences[i]=v});
  parent.add(group);
 }
 function dispose(){dead=true;slots.forEach(detach);sources.forEach(release);sources.clear()}
 return {load,draw,dispose};
}
