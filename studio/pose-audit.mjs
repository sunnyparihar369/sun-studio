import {Bone,Box3,Euler,Matrix4,Object3D,Quaternion,Vector3} from 'three';
import {actor} from '../src/actor.mjs';

// Run the same kinematics as playback, omitting meshes. Project authored
// targets and actual bones through the full hierarchy before comparing.
const empty={rotation:{}};
const draw={
 bone(parent,name,x,y,z){
  const b=new Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b;
 },
 shape(){return empty}
};
const V=Vector3;
function frame(x,y,z,rx,ry,rz,w,h=w,d=w){
 return new Matrix4().compose(new V(x,y,z),new Quaternion().setFromEuler(new Euler(rx,ry,rz)),new V(w,h,d));
}
const solidBox=new Box3(new V(-.43,-.43,-.43),new V(.43,.43,.43));
function obstacles(commands){
 const stack=[new Matrix4()],objects=[],actors=[];
 for(const [op,...a] of commands){
  const basis=stack.at(-1);
  if(op==='begin')stack.push(basis.clone().multiply(frame(...a)));
  if(op==='end')stack.pop();
  if(op==='actor')actors.push([basis,a[0]]);
  if(op==='shape'&&['box','round','sphere'].includes(a[0])){
   const [kind,x,y,z,w,h,d,,rx,ry,rz]=a;
   if(Math.min(w,h,d)<.025)continue;
   const matrix=basis.clone().multiply(frame(x,y,z,rx,ry,rz,w,h,d));
   objects.push({kind,inverse:matrix.invert()});
  }
 }
 return {objects,actors};
}
function penetrating(p,objects){
 const local=new V();
 for(const {kind,inverse} of objects){
  local.copy(p).applyMatrix4(inverse);
  if(kind==='sphere'?local.lengthSq()<.185:solidBox.containsPoint(local))return true;
 }
 return false;
}

export function checkPoses(commands,sec,point,issue){
 if(!commands.some(r=>r[0]==='actor'))return;
 const {objects,actors}=obstacles(commands);
 const palms=[];
 for(const [i,[basis,p]] of actors.entries()){
  const parent=new Object3D();
  parent.matrixAutoUpdate=false;parent.matrix.copy(basis);
  const root=actor(draw,parent,p,sec,[]);
  parent.updateMatrixWorld(true);
  const scale=root.getWorldScale(new V()).x;
  const position=name=>root.getObjectByName(name).getWorldPosition(new V());
  const key='Actor '+(p.castId||i+1);
  point(key,position('base').toArray(),false,scale);
  for(const side of ['left','right']){
   const name=key+' '+side;
   const ankle=position(side+'Ankle'),hand=position(side+'Palm'),elbow=position(side+'Elbow');
   const hold=p[side+'Plant'];
   const foot=p[side+'Foot'];
   point(name+'Foot',ankle.toArray(),hold??(foot?Math.abs(foot[1]-.097)<.009:Math.abs(ankle.y-.097*scale)<.006),scale,hold===true);
   point(name+'Hand',hand.toArray(),false,scale);
   for(const [joint,kind] of [[ankle,'Foot'],[hand,'Hand']]){
    const target=p[side+kind];
    if(target&&joint.distanceTo(new V(...target).applyMatrix4(root.matrixWorld))>.012*scale)
     issue('reach',name+kind,'Target exceeds joint limits. Move the root or bring the target closer.',kind==='Foot'&&hold===true);
   }
   for(const [part,low,high] of [['Pitch',-.38,1.05],['Wrist',-.85,.85],['Roll',-1.48,1.48],['Elbow',0,2.67],['Knee',0,2.74],['Arm',-1.3,3.1],['Thigh',-.9,2.65]]){
    const n=p[side+part];
    if(n<low||n>high)issue('limit',name+part,'Rotation clipped. Keep '+part+' within '+low+' to '+high+' radians.');
   }
   const direction=new V(0,-1,0).applyQuaternion(root.getObjectByName(side+'Palm').getWorldQuaternion(new Quaternion()));
   if(direction.dot(hand.clone().sub(elbow).normalize())<Math.cos(1.18))
    issue('wrist',name+'Palm','The hand folds sharply relative to the forearm. Reposition the elbow or pointing target.');
   if(palms.some(other=>other.hand.distanceTo(hand)<.074*Math.min(scale,other.scale)))
    issue('overlap',name+'Hand','Hands overlap. Check the grip and silhouettes.');
   palms.push({hand,scale});
   if(hand.distanceTo(position('head'))<.216*scale)
    issue('intersection',name+'Hand','Wrist penetrates the head.');
   for(const [part,joint] of [['Palm',hand],['Elbow',elbow],['Knee',position(side+'Knee')],['Ankle',ankle]]){
    if(penetrating(joint,objects))issue('intersection',name+part,'Joint is inside a solid prop. Check contact and depth.');
   }
  }
 }
}
