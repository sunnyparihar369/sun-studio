import {WORLD_PRESETS} from './doorless/worlds.mjs';
import {buildProceduralEnvironment} from './doorless/environment.mjs';
import {finishes,drawLabels} from './explainer.mjs';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {actor} from './actor.mjs';
import {makeOptics} from './optics.mjs';

// The same geometry, posing and camera math are used in the review sheet and export.
export function makeStage(renderer){
 const root=new T.Group(),pool=[],lights=[];
 const geometries={
  box:new T.BoxGeometry(),round:new RoundedBoxGeometry(1,1,1,2,.18),
  sphere:new T.SphereGeometry(.5,20,14),cylinder:new T.CylinderGeometry(.5,.5,1,24),
  cone:new T.ConeGeometry(.5,1,24),torus:new T.TorusGeometry(.445,.054,8,32)
 };
 const sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
 const bg=new T.Color(),fog=new T.FogExp2();
 const rim=new T.DirectionalLight();
 let finish='matte',environment,activeWorld,gradient,optics;
 const original=renderer&&[renderer.toneMapping,renderer.toneMappingExposure,renderer.shadowMap.type];
 function setWorld(scene,name){
  const preset=WORLD_PRESETS[name];
  if(activeWorld!==name){
   environment?.dispose();gradient?.dispose();environment=gradient=undefined;
   activeWorld=name;
   if(renderer){
    renderer.toneMapping=preset?T.ACESFilmicToneMapping:original[0];
    renderer.toneMappingExposure=preset?preset.exposure:original[1];
    renderer.shadowMap.type=preset?T.PCFSoftShadowMap:original[2];
    if(preset)environment=buildProceduralEnvironment(renderer,preset);
   }
   if(preset){
    const pixels=new Uint8Array(128*4),bottom=new T.Color(preset.bgBottom),top=new T.Color(preset.bgTop);
    for(let i=0;i<128;i++){
     const c=bottom.clone().lerp(top,i/127).convertLinearToSRGB();
     pixels.set([255*c.r,255*c.g,255*c.b,255],i*4);
    }
    gradient=new T.DataTexture(pixels,1,128);
    gradient.colorSpace=T.SRGBColorSpace;gradient.magFilter=T.LinearFilter;gradient.needsUpdate=true;
   }
  }
  scene.environment=environment?.texture||null;
  if(!preset)return;
  sky.color.set(preset.hemiSky);sky.groundColor.set(preset.hemiGround);sky.intensity=preset.hemiIntensity;
  sun.color.set(preset.sunColor);sun.position.set(...preset.sunPos);sun.intensity=preset.sunIntensity;
  rim.color.set(preset.rimColor);rim.position.set(...preset.rimPos);rim.intensity=preset.rimIntensity;
  rim.target=sun.target;root.add(rim);
  return preset;
 }
 function coat(material){
  const [roughness,metalness,opacity]=finishes[finish];
  if(material.transparent!==(opacity<1))material.needsUpdate=true;
  Object.assign(material,{roughness,metalness,opacity,transparent:opacity<1,depthWrite:opacity===1});
 }
 // Instancing is limited to unparented, non-emissive primitives. Bones and
 // nested transforms keep individual matrices for articulated animation.
 const batches=new Map(),pose=new T.Object3D(),tint=new T.Color();
 function instance(kind,x,y,z,w,h,d,color,rx,ry,rz){
  const key=kind+'-'+finish;
  let mesh=batches.get(key);
  if(!mesh){
   mesh=new T.InstancedMesh(geometries[kind],new T.MeshStandardMaterial({roughness:.72}),550);
   mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
   coat(mesh.material);batches.set(key,mesh);
  }
  if(!mesh.count)root.add(mesh);
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();
  mesh.setMatrixAt(mesh.count,pose.matrix);
  mesh.setColorAt(mesh.count++,tint.set(color));
 }
 let index=0;
 function take(type,parent){
  let slot=pool[index];
  if(slot?.type!==type){
   slot?.obj.material?.dispose();slot?.geometry?.dispose();
   const obj=type==='bone'?new T.Bone():new T.Mesh(geometries.box,new T.MeshStandardMaterial({roughness:.72}));
   slot=pool[index]={type,obj};
  }
  index++;
  const {obj}=slot;
  obj.clear();obj.position.set(0,0,0);obj.scale.set(1,1,1);obj.rotation.set(0,0,0,'XYZ');
  parent.add(obj);
  return obj;
 }
 function bone(parent,name,x,y,z){
  const joint=take('bone',parent);
  joint.name=name;joint.position.set(x,y,z);
  return joint;
 }
 function shape(parent,kind,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,glow=0){
  const obj=take('shape',parent);
  coat(obj.material);obj.geometry=geometries[kind];obj.castShadow=glow===0;obj.receiveShadow=true;
  obj.material.color.set(color);obj.material.emissive.set(color);obj.material.emissiveIntensity=glow;
  obj.scale.set(w,h,d);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);
  return obj;
 }
 const draw={bone,shape};
 function update(scene,camera,commands,seconds,cues,background){
  index=0;root.clear();finish='matte';
  for(const mesh of batches.values())mesh.count=0;
  const stack=[root];
  let n=0,directed=false;
  sky.color.set('#fffafa');sky.groundColor.set('#d0bdd1');sky.intensity=1.7;
  sun.position.set(4,7,4);sun.intensity=2.25;sun.color.set('#fff2df');
  root.add(sky,sun,sun.target);bg.set(background);
  const preset=setWorld(scene,commands.find(row=>row[0]==='world')?.[1]);
  let customSky=false,haze;
  for(const [op,...a] of commands){
   const current=stack.at(-1);
   switch(op){
    case 'camera':
     camera.position.set(a[0],a[1],a[2]);camera.lookAt(a[3],a[4],a[5]);camera.fov=a[6];
     camera.updateProjectionMatrix();camera.updateMatrixWorld();
     sun.target.position.set(a[3],a[4],a[5]);break;
    case 'finish':finish=a[0];break;
    case 'atmosphere':haze=a;break;
    case 'sky':customSky=true;bg.set(a[0]);sky.groundColor.set(a[1]);sky.intensity=a[2];break;
    case 'light':
     if(a[5]==='sun'){
      sun.position.set(a[0],a[1],a[2]);sun.color.set(a[3]);sun.intensity=a[4];directed=true;
     }else{
      const lamp=lights[n]??=new T.PointLight();n++;
      lamp.position.set(a[0],a[1],a[2]);lamp.color.set(a[3]);lamp.intensity=a[4];
      current.add(lamp);
     }
     break;
    case 'shape':if(current===root&&a[11]===0&&finish!=='glass')instance(...a);else shape(current,...a);break;
    case 'lathe':{
     const item=take('lathe',current),slot=pool[index-1],profile=a[0],key=profile.join(',');
     if(key!==slot.profile){
      const points=[];
      for(let i=0;i<profile.length;i+=2)points.push(new T.Vector2(profile[i],profile[i+1]));
      slot.geometry?.dispose();
      slot.geometry=new T.LatheGeometry(points,80);
      slot.profile=key;
     }
     item.geometry=slot.geometry;coat(item.material);
     item.material.color.set(a[1]);item.material.side=T.DoubleSide;
     item.castShadow=item.receiveShadow=true;
     break;
    }
    case 'mesh':{
     const item=take('mesh',current),slot=pool[index-1];
     if(slot.geometry?.attributes.position.count!==a[0].length/3){
      slot.geometry?.dispose();
      slot.geometry=new T.BufferGeometry();
      slot.geometry.setAttribute('position',new T.Float32BufferAttribute(a[0],3));
     }else{
      const attr=slot.geometry.attributes.position;
      attr.array.set(a[0]);attr.needsUpdate=true;
     }
     item.geometry=slot.geometry;item.geometry.computeVertexNormals();item.geometry.computeBoundingSphere();
     coat(item.material);item.material.color.set(a[1]);item.material.side=T.DoubleSide;
     item.castShadow=true;item.receiveShadow=true;
     break;
    }
    case 'cineLens':{
     optics??=makeOptics();
     optics.pose(a);current.add(optics.root);root.add(optics.background);break;
    }
    case 'actor':actor(draw,current,a[0],seconds,cues);break;
    case 'begin':{
     const joint=bone(current,'group',a[0],a[1],a[2]);
     joint.rotation.set(a[3],a[4],a[5]);joint.scale.setScalar(a[6]);
     stack.push(joint);break;
    }
    case 'end':stack.pop();break;
   }
  }
  for(const mesh of batches.values())if(mesh.count){
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
   mesh.computeBoundingSphere();
  }
  if(!directed)sun.position.add(sun.target.position);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:60});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00025;sun.shadow.normalBias=.013;
  scene.background=gradient&&!customSky?gradient:bg;fog.color.set(preset&&!customSky?preset.fogColor:bg);fog.density=preset?.fogDensity??.021;scene.fog=fog;
  if(haze){fog.color.set(haze[0]);fog.density=haze[1]}
  root.updateMatrixWorld(true);
 }
 const dispose=()=>{
  optics?.dispose();
  for(const slot of pool){slot.obj.material?.dispose();slot.geometry?.dispose()}
  for(const g of Object.values(geometries))g.dispose();
  for(const mesh of batches.values()){mesh.dispose();mesh.material.dispose()}
  environment?.dispose();gradient?.dispose();
  if(renderer&&original)[renderer.toneMapping,renderer.toneMappingExposure,renderer.shadowMap.type]=original;
  sun.shadow.dispose();
 };
 return {root,update,dispose};
}

export function preview(w,h,samples,background,cues,details=[]){
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 const camera=new T.PerspectiveCamera(40,w/h,.03,300);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.setSize(w,h,false);
 const stage=makeStage(renderer),scene=new T.Scene();scene.add(stage.root);
 try{
  return samples.map(([ops,time],index)=>{
   const scale=details.includes(index)?2:1;
   if(renderer.domElement.width!==w*scale)renderer.setSize(w*scale,h*scale,false);
   stage.update(scene,camera,ops,time,cues,background);
   renderer.render(scene,camera);
   if(!ops.some(row=>row[0]==='label'||(row[0]==='cineLens'&&row[6])))return renderer.domElement.toDataURL('image/png');
   const layer=document.createElement('canvas');layer.width=w*scale;layer.height=h*scale;
   const ctx=layer.getContext('2d');ctx.drawImage(renderer.domElement,0,0);
   drawLabels(ctx,ops,layer.width,layer.height);
   return layer.toDataURL('image/png');
  });
 }finally{stage.dispose();renderer.dispose();renderer.forceContextLoss()}
}
