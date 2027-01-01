// Pure math shared with the isolated animation worker. No clocks or mutable pose history.
const turn=Math.PI*2;
const limitTo=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const blendStep=n=>n*n*(3-2*n);
export function settle(elapsed,hz=3,damping=6){
 if(elapsed<=0)return 0;
 return Math.exp(-Math.max(0,damping)*elapsed)*Math.sin(turn*hz*elapsed);
}
export function expression(name,strength=1){
 const faces={neutral:[0,0,0,0],concern:[.57,-.47,.14,.19],joy:[.27,.98,.29,.1],
  focus:[-.65,-.12,.21,0],surprise:[.98,-.22,0,.86],sad:[.37,-.84,.13,.06]};
 if(!Object.hasOwn(faces,name))throw Error('Unknown facial expression');
 const [brow,smile,squint,jawOpen]=faces[name].map(v=>v*limitTo(strength,0,1));
 return {brow,smile,squint,jawOpen};
}
// Travel is specified in metres per stride. During stance, the local ankle
// travels backwards at exactly the root speed. During swing, a cubic brings
// the shoe forward with zero world velocity at lift-off and touchdown.
export function perform(move,time,options={}){
 if(!['idle','walk','run','crouch','jump','wave','reach'].includes(move)||!Number.isFinite(time))
  throw Error('Use a supported move and a time in seconds');
 const running=move==='run',walking=move==='walk'||running;
 const {x=0,y=0,z=0,yaw=0,scale=1,tempo=1}=options;
 const cycle=time*limitTo(tempo,.1,4)*(running?1.5:1);
 const step=running?1.46:.87,stance=running?.36:.59;
 const distance=walking?cycle*step*scale:0;
 const p={x:x+Math.sin(yaw)*distance,y,z:z+Math.cos(yaw)*distance,yaw,scale,
  leftPlant:true,rightPlant:true,hipShift:0,hipLift:0,secondary:.2,walk:cycle*turn,
  leftFoot:[.108,.097,0],rightFoot:[-.108,.097,0],
  leftArm:-.1,rightArm:-.1,rightElbow:.2,leftElbow:.2,
  lean:.012*Math.sin(cycle*turn*.38),nod:.012*Math.sin(cycle*turn*.38-.6)};
 if(walking){
  p.lean=running?.23:.066;
  p.secondary=running?.98:.45;
  p.twist=(running?.17:.105)*Math.cos(turn*(cycle-.04));
  p.nod=-p.lean*.72+.029*Math.sin(2*turn*cycle);
  p.hipShift=(running?.019:.04)*Math.cos(turn*(cycle-stance*.5));
  p.sway=-p.hipShift*.75;
  const air=running?Math.sin(Math.PI*limitTo((((cycle%.5)+.5)%.5-stance)/(.5-stance),0,1)):0;
  p.hipLift=running?-.054-.047*Math.sin(turn*cycle*2-.55)+.027*air:-.041-.019*Math.cos(2*turn*cycle-.5);
  for(const [side,offset] of [['left',0],['right',.5]]){
   const phase=cycle+offset-Math.floor(cycle+offset);
   const f=limitTo((phase-stance)/(1-stance),0,1),lift=Math.sin(Math.PI*f)**2;
   const forward=step*(stance*.5-phase+blendStep(f));
   const up=.097+(running?.284:.099)*lift*(1+.33*Math.sin(turn*f));
   p[side+'Foot']=[side==='left'?.108:-.108,up,forward];
   p[side+'Plant']=phase<=stance;
   // A trailing toe drops on recovery, the heel leads into landing.
   // Limit toe pitch by the clearance under the actual sole.
   const pitch=(running?.98:.48)*Math.sin(turn*f)*Math.sin(Math.PI*f);
   p[side+'Pitch']=limitTo(pitch,-Math.min(.32,(up-.097)/.12),Math.min(.94,(up-.097)/.214));
   p[side+'Arm']=-(running?.82:.44)*Math.cos(turn*(phase-.055))-(running?.41:.21);
   p[side+'Elbow']=(running?1.25:.42)-.17*Math.cos(turn*phase);
   p[side+'Roll']=.09*Math.sin(turn*phase);
   p[side+'Grip']=running?.71:.21;
   // Lower the pelvis if necessary. Neither leg may stretch to reach the floor.
   p.hipLift=Math.min(p.hipLift,up+Math.sqrt(Math.max(0,.782**2-forward**2-p.hipShift**2))-.87);
  }
 }else{
  const pulse=Math.sin(Math.PI*limitTo(cycle,0,1))**2;
  if(move==='crouch'){p.crouch=.85*pulse;p.lean=.39*pulse;p.leftArm=p.rightArm=.74*pulse}
  if(move==='jump'){
   const flight=limitTo((cycle-.22)/.56,0,1);
   p.y+=scale*.46*4*flight*(1-flight);
   p.leftPlant=p.rightPlant=flight===0||flight===1;
   p.crouch=.45*Math.sin(Math.PI*limitTo(cycle/.22,0,1))**2+.5*Math.sin(Math.PI*limitTo((cycle-.78)/.22,0,1))**2+.22*4*flight*(1-flight);
   p.leftArm=p.rightArm=2.65*pulse;p.secondary=1;
  }
  if(move==='wave'){
   p.rightArm=1.82*pulse;p.rightSpread=.68*pulse;p.rightElbow=1.21*pulse;
   p.rightOpen=pulse;p.rightWrist=.42*pulse*Math.sin(turn*cycle*3);
  }
  if(move==='reach'){p.rightHand=[-.27,.89+.37*pulse,.07+.445*pulse];p.rightOpen=.75-.72*pulse}
 }
 return p;
}

// Orthographic profile of the same performance, y down. Each point can
// drive original paths, clothes and shading in a 2D animation.
export function profile(p,origin,pixels=180,dir=1){
 if(!Array.isArray(origin)||origin.length!==2||!(pixels>0)||Math.abs(dir)!==1)throw Error('Expected floor origin, scale and direction');
 const scale=pixels*(p.scale||1);
 const place=(x,y)=>[origin[0]+dir*(pixels*(p.z||0)+x*scale),origin[1]-pixels*(p.y||0)+y*scale];
 const height=.87-.35*(p.crouch||0)+(p.hipLift||0),lean=p.lean||0;
 const shift=(point,length,angle)=>[point[0]+dir*scale*length*Math.sin(angle),point[1]+scale*length*Math.cos(angle)];
 const hip=place(0,-height),shoulder=place(.409*Math.sin(lean),-height-.409*Math.cos(lean));
 const result={hip,shoulder,head:place(.79*Math.sin(lean),-height-.79*Math.cos(lean))};
 function solve(a,b,u,v,sign){
  const dx=(b[0]-a[0])*dir,dy=b[1]-a[1],d=Math.hypot(dx,dy);
  if(d<Math.abs(u-v)*scale||d>(u+v)*scale+.001)throw Error('Profile target outside limb reach');
  const along=(d*d+(u*u-v*v)*scale**2)/(2*d);
  const offset=sign*Math.sqrt(Math.max(0,(u*scale)**2-along**2));
  return [a[0]+dir*(dx*along+dy*offset)/d,a[1]+(dy*along-dx*offset)/d];
 }
 for(const side of ['left','right']){
  const foot=p[side+'Foot']||[0,.097,0],ankle=place(foot[2],-foot[1]);
  const angle=(p[side+'Arm']||0)-lean,target=p[side+'Hand'];
  const wrist=target?place(target[2],-target[1]):null;
  const elbow=wrist?solve(shoulder,wrist,.277,.265,-1):shift(shoulder,.277,angle);
  result[side]={ankle,knee:solve(hip,ankle,.398,.386,1),elbow,wrist:wrist||shift(elbow,.265,angle+(p[side+'Elbow']||0)),planted:p[side+'Plant']};
 }
 return result;
}
