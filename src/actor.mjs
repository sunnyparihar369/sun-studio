import * as T from 'three';
import {mouthAt} from './spatial.mjs';
const V=T.Vector3, down=new V(0,-1,0),cap=(v,min,max)=>Math.max(min,Math.min(max,v));
const {sin,cos,PI}=Math;

// Solve a two-segment limb in its parent's coordinate space. Project the pole
// onto the bend plane to keep elbows and knees on the intended side.
export function solveLimb(goal,pole,a,b){
 const axis=goal.clone(),length=axis.length();
 if(length<1e-6)axis.copy(down);else axis.divideScalar(length);
 const reach=cap(length,Math.abs(a-b)+.00001,a+b-.00001);
 const along=(a*a+reach*reach-b*b)/(2*reach);
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));
 if(bend.lengthSq()<1e-7)bend.crossVectors(axis,Math.abs(axis.x)<.9?new V(1,0,0):new V(0,1,0));
 const joint=axis.clone().multiplyScalar(along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,a*a-along*along)));
 return {joint,end:axis.multiplyScalar(reach)};
}

export function actor(draw,parent,p,sec,cues){
 const {bone,shape}=draw;
 const {skin='#bc704a',shirt='#149d92',hair='#282036',pants='#29365b',trim='#ffd36a',shoes='#492e38'}=p;
 const root=bone(parent,'base',p.x||0,p.y||0,p.z||0);
 root.rotation.y=p.yaw||0;root.scale.setScalar(p.scale||1);
 const step=p.walk??sec*6,stride=cap(p.stride||0,0,1);
 const hips=bone(root,'hips',0,.87-.35*cap(p.crouch||0,0,1)-.033*stride*Math.abs(sin(step)),0);
 const spine=bone(hips,'spine',0,0,0);
 spine.rotation.set(p.lean||0,p.twist||0,(p.sway||0)+.023*stride*cos(step));
 const ball=(g,x,y,z,w,h,d,c)=>shape(g,'sphere',x,y,z,w,h,d,c);
 const round=(g,x,y,z,w,h,d,c)=>shape(g,'round',x,y,z,w,h,d,c);
 ball(hips,0,.015,0,.39,.22,.31,pants);
 round(spine,0,.235,0,.43,.52,.33,shirt);
 round(spine,0,.045,0,.44,.067,.338,trim);
 ball(spine,0,.49,0,.225,.22,.21,skin);
 ball(spine,0,.464,0,.29,.115,.27,trim);
 for(let i=0;i<3;i++)ball(spine,0,.16+i*.105,.165,.026,.026,.011,trim);
 const head=bone(spine,'neck',0,.55,0);
 head.rotation.set((p.nod||0)+.015*sin(sec*3),p.look||0,p.tilt||0,'YXZ');
 const face=bone(head,'head',0,.248,0);
 ball(face,0,0,0,.584,.622,.54,skin);
 ball(face,0,-.065,.258,.082,.071,.069,skin);
 if(p.haircut!=='bald'){
  ball(face,0,.122,-.04,.618,.477,.548,hair);
  ball(face,-.088,.202,.126,.445,.192,.289,hair).rotation.z=.24;
  ball(face,.163,.197,.122,.238,.219,.236,hair);
  if(p.haircut==='bun')ball(face,.02,.328,-.105,.307,.292,.296,hair);
  if(p.haircut==='curls')for(let j=0;j<11;j++){
   const a=j*2*PI/11;
   ball(face,.22*cos(a),.204+.03*sin(j*4),.19*sin(a),.203,.212,.19,hair);
  }
 }
 const blink=cap(p.blink??(1-Math.abs((sec+1.79)%3.54-.11)*10),0,1);
 for(const side of [-1,1]){
  const x=side*.112;
  ball(face,.287*side,-.043,0,.095,.133,.105,skin);
  if(p.haircut!=='bald')ball(face,side*.257,.062,.025,.073,.194,.192,hair);
  const eye=bone(face,'eye',x,-.019,.244);
  eye.rotation.y=.34*side;
  eye.scale.y=Math.max(.045,1-blink);
  ball(eye,0,0,0,.108,.12,.036,'#fff6e8');
  const gx=.019*cap(p.gazeX||0,-1,1),gy=.018*cap(p.gazeY||0,-1,1);
  ball(eye,gx,gy,.017,.064,.083,.023,'#251e31');
  ball(eye,gx-.011,gy+.017,.029,.017,.019,.007,'#ffffff');
  ball(face,x,.071+.035*cap(p.brow||0,-1,1),.239,.122,.025,.025,hair).rotation.z=side*(.08-.35*(p.brow||0));
  if(p.glasses){
   const rim=shape(face,'torus',x,-.016,.278,.192,.192,.192,'#302335');
   rim.rotation.y=.26*side;
   round(face,0,-.004,.288,.06,.012,.014,'#302335');
  }
 }
 const [mw,mh,teeth]=mouthAt(p.speak?cues:null,sec);
 const smile=cap(p.smile??.38,-1,1);
 const jaw=bone(face,'jaw',0,-.133,.242);
 jaw.rotation.x=.44;
 ball(jaw,0,-mh*.23,0,mw*1.65,mh+.009,.018,'#3a1b2c');
 if(mh>.014){
  if(teeth)ball(jaw,0,mh*.09,.009,mw*1.34,teeth*mh*.62,.007,'#fff2db');
  if(mh>.038)ball(jaw,0,-mh*.52,.009,mw*1.04,.014,.008,'#d96f75');
 }
 for(const side of [-1,1]){
  ball(jaw,side*mw*.72,.011*smile,0,.05,.011,.012,'#3a1b2c').rotation.z=side*smile*.68;
  const name=side===1?'left':'right';
  for(const arm of [false,true]){
   const parentJoint=arm?spine:hips;
   const top=bone(parentJoint,name+(arm?'Shoulder':'Hip'),side*(arm?.246:.108),arm?.409:0,0);
   const a=arm?.277:.398,b=arm?.265:.386;
   const mid=bone(top,name+(arm?'Elbow':'Knee'),0,-a,0);
   const tip=bone(mid,name+(arm?'Palm':'Ankle'),0,-b,0);
   const target=p[name+(arm?'Hand':'Foot')];
   const phase=step+(side===1?PI:0),swing=sin(phase)*stride;
   const angle=p[name+(arm?'Arm':'Thigh')],hinge=p[name+(arm?'Elbow':'Knee')];
   if(target||(!arm&&angle==null&&hinge==null)){
    const goal=new V(...(target||[side*.108,.097+.118*stride*Math.max(0,cos(phase)),.218*swing]));
    goal.sub(hips.position);
    if(arm)goal.applyQuaternion(spine.quaternion.clone().invert());
    goal.sub(top.position);
    const {joint,end}=solveLimb(goal,arm?new V(side*.65,-.8,-1):new V(0,0,1),a,b);
    top.quaternion.setFromUnitVectors(down,joint.clone().normalize());
    mid.quaternion.setFromUnitVectors(down,end.sub(joint).normalize()).premultiply(top.quaternion.clone().invert());
   }else{
    top.rotation.set(-(angle??(arm?-.45*swing:.45*swing)),0,arm?side*(p[name+'Spread']??.13):0,'ZXY');
    mid.rotation.x=arm?-(hinge??.28):(hinge??.12);
   }
   const width=arm?.136:.17;
   for(const [joint,length,color] of [[top,a,arm?shirt:pants],[mid,b,arm?skin:pants]]){
    ball(joint,0,0,0,width,width,width,color);
    shape(joint,'cylinder',0,-length/2,0,width,length,width,color);
   }
   if(arm){
    const point=p[name+'Point'],open=cap(p[name+'Open']||0,0,1);
    if(point){
     const world=spine.quaternion.clone().multiply(top.quaternion).multiply(mid.quaternion);
     const palm=new V(0,-a,0).applyQuaternion(top.quaternion)
      .add(new V(0,-b,0).applyQuaternion(mid.quaternion).applyQuaternion(top.quaternion))
      .add(top.position).applyQuaternion(spine.quaternion).add(hips.position);
     const aim=new V(...point).sub(palm);
     if(aim.lengthSq()>1e-7)tip.quaternion.setFromUnitVectors(down,aim.normalize()).premultiply(world.invert());
    }
    ball(tip,0,-.011,0,.131,.132,.099,skin);
    const thumb=bone(tip,name+'Thumb',side*-.053,-.009,.032);
    thumb.rotation.z=-side*(.13+.55*open);
    ball(thumb,0,-.013,0,.046,.081,.045,skin);
    for(let j=0;j<4;j++){
     const digit=bone(tip,name+'Digit'+j,(j-1.5)*side*.029,-.049,.001);
     const straight=point&&j===0;
     digit.rotation.z=straight?0:(j-1.5)*side*.15*open;
     digit.rotation.x=straight?0:-1.14*(1-open);
     const len=straight?.073:.045-.004*Math.abs(j-1);
     ball(digit,0,-len/2,0,.035,len+.017,.038,skin);
     const second=bone(digit,name+'Tip'+j,0,-len,0);
     second.rotation.x=straight?0:-1.75*(1-open);
     ball(second,0,-len*.31,0,.033,len*.77+.01,.035,skin);
    }
    ball(mid,0,-b*.8,0,.147,.068,.145,trim);
   }else{
    tip.quaternion.copy(top.quaternion).multiply(mid.quaternion).invert();
    round(tip,0,-.01,.046,.192,.146,.302,shoes);
    round(tip,0,-.071,.046,.196,.048,.31,'#ffefd3');
   }
  }
 }
 return root;
}
