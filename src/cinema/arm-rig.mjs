// Sun Studio 2D character controls. Pure math shared with isolated motion programs.
// Screen coordinates, radians clockwise. The hand artwork points down at angle 0.
const radians=Math.PI/180;
const limit=(n,a,b)=>Math.max(a,Math.min(n,b));
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const step2=(p,r,a)=>[p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)];
function point2(p){
 if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('Expected a finite [x,y] point');
 return p
}
// Art-direction defaults, expressed in the character's local frame.
// Each digit has a curl from 0 to 1, starting at the thumb.
const hands={
 rest:  {range:12,curl:[.24,.09,.13,.19,.24]},
 drape: {range:18,curl:[.32,.20,.25,.33,.42]},
 pinch: {range:32,curl:[.66,.48,.69,.8,.87]},
 grip:  {range:38,curl:[.60,.66,.77,.82,.84]},
 open:  {range:28,curl:[.13,.02,.03,.05,.09]}
};
export function handShape(preset='rest',closure=0){
 if(!Object.prototype.hasOwnProperty.call(hands,preset)||!Number.isFinite(closure))throw Error('Invalid hand pose');
 const h=hands[preset];
 const curl=h.curl.map(v=>limit(v+closure,0,1));
 // Four fingertip centerlines in the palm's unrotated 25-unit frame.
 const fingers=curl.slice(1).map((v,i)=>({
  base:[-10+i*7.35,26-i*.86],length:[29,34,30,22][i]*(1-.34*v),
  angle:.055-.036*i,bend:-1-9*v
 }));
 return {preset,range:h.range*radians,curl,fingers,thumbAngle:-.34*curl[0]}
}
// Forward or inverse placement of a point on a rotated, mirrored prop.
export function gripPoint(origin,offset,angle=0,scale=1,side=1){
 const [x,y]=point2(origin),[a,b]=point2(offset);
 if(!Number.isFinite(angle)||!Number.isFinite(scale)||scale<=0||Math.abs(side)!==1)throw Error('Invalid grip transform');
 const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
 return [x+a*side*c-b*s,y+a*side*s+b*c]
}
function interval(pair){
 if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite)||pair[0]>pair[1])throw Error('Invalid joint limits');
 return pair
}
// Solve to the contact point, not to a wrist that is later rotated away
// from its grip. Incorporate the palm into one virtual lower segment, solve
// once, then reconstruct the physical wrist from the unmodified lower length.
export function poseArm(shoulder,target,pole,options={}){
 const [x,y]=point2(shoulder),[tx,ty]=point2(target),[px,py]=point2(pole);
 const {upper=113,lower=107,palm=25,side=1,flex=0,preset='rest',closure=0,turn=0,upperDepth=0,lowerDepth=0}=options;
 if(![upper,lower,palm,flex,turn,upperDepth,lowerDepth].every(Number.isFinite)||
    upper<=Math.abs(upperDepth)||lower<=Math.abs(lowerDepth)||palm<0||
    Math.abs(side)!==1)throw Error('Invalid arm dimensions or rotation');
 // A segment coming toward the camera spans less of the drawing. Preserve
 // its actual length rather than stretching the elbow to fit the projection.
 const u=Math.sqrt(upper**2-upperDepth**2),l=Math.sqrt(lower**2-lowerDepth**2);
 const hand=handShape(preset,closure);
 const wristRange=interval(options.wristRange??[-hand.range,hand.range]);
 const elbowRange=interval(options.elbowRange??[0,155*radians]);
 if(elbowRange[0]<0||elbowRange[1]>Math.PI||wristRange[0]<-Math.PI/2||wristRange[1]>Math.PI/2)
  throw Error('Joint limits out of range');
 const delta=limit(flex,...wristRange);
 const ax=l+palm*Math.cos(delta),ay=palm*Math.sin(delta);
 const reach=Math.hypot(ax,ay),offset=Math.atan2(ay,ax);
 const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
 const cross=dx*(py-y)-dy*(px-x);
 const bend=Math.abs(cross)>.000001?Math.sign(cross):-side;
 const law=(d*d-u*u-reach*reach)/(2*u*reach);
 const requested=Math.acos(limit(law,-1,1))+bend*offset;
 const elbowFlex=limit(requested,...elbowRange);
 const beta=-bend*elbowFlex;
 const dir=(d?Math.atan2(dy,dx):Math.PI/2)-Math.atan2(reach*Math.sin(beta+offset),u+reach*Math.cos(beta+offset));
 const local=norm(dir-turn);
 const shoulderFlex=options.shoulderRange?limit(local,...interval(options.shoulderRange)):local;
 const alpha=turn+shoulderFlex;
 const elbow=step2(shoulder,u,alpha),wrist=step2(elbow,l,alpha+beta);
 const angle=norm(alpha+beta+delta-Math.PI/2);
 const contact=step2(wrist,palm,angle+Math.PI/2);
 const limited=[];
 if(Math.abs(delta-flex)>1e-8)limited.push('wrist');
 if(Math.abs(requested-elbowFlex)>1e-8)limited.push('elbow');
 if(Math.abs(shoulderFlex-local)>1e-8)limited.push('shoulder');
 return {shoulder,elbow,wrist,angle,contact,target,side,bend,hand,flex:delta,elbowFlex,shoulderFlex,upperDepth,lowerDepth,
  wristRange,upper,lower,palm,
  error:distance(contact,target),limited}
}
// Signed clearance for two 2D capsules. A repeated endpoint represents a disk.
function pointSegment(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
 const k=den?limit(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den,0,1):0;
 return Math.hypot(p[0]-a[0]-k*dx,p[1]-a[1]-k*dy)
}
function segmentGap(a,b,c,d){
 const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return 0;
 return Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b))
}
// Supply only obstacles occupying the same depth plane. A forearm in
// front of a torso, or a grip around its prop, may intentionally overlap.
export function armIssues(arm,obstacles=[],options={}){
 const {tolerance=.01,radii=[0,0,0]}=options;
 if(!Number.isFinite(tolerance)||tolerance<0||!Array.isArray(radii)||radii.length!==3||
    !radii.every(n=>Number.isFinite(n)&&n>=0))throw Error('Invalid contact tolerances');
 const out=arm.limited.map(name=>name+' limit');
 const pts=[arm.shoulder,arm.elbow,arm.wrist,arm.contact].map(point2);
 const [s,e,w]=pts;
 const relative=norm(arm.angle-Math.atan2(e[0]-w[0],w[1]-e[1]));
 if(!Number.isFinite(relative)||relative<arm.wristRange[0]-1e-6||relative>arm.wristRange[1]+1e-6)
  out.push('wrist rotation outside preset');
 if(Math.abs(Math.hypot(distance(s,e),arm.upperDepth)-arm.upper)>1e-5||
    Math.abs(Math.hypot(distance(e,w),arm.lowerDepth)-arm.lower)>1e-5)out.push('arm length changed');
 const error=distance(gripPoint(w,[0,arm.palm],arm.angle),arm.target);
 if(error>tolerance)out.push('contact missed by '+error.toFixed(2));
 for(const {a,b=a,radius=0,name='obstacle',parts=['upper','forearm','palm']} of obstacles){
  point2(a);point2(b);
  if(!Number.isFinite(radius)||radius<0)throw Error('Invalid collision radius');
  for(const [i,part] of ['upper','forearm','palm'].entries()){
   if(!parts.includes(part))continue;
   const gap=segmentGap(pts[i],pts[i+1],a,b)-radius-radii[i];
   if(gap < -1e-6||gap===0&&radius+radii[i]===0)out.push(part+' intersects '+name)
  }
 }
 return out
}
export function checkArm(arm,obstacles=[],options={}){
 const issues=armIssues(arm,obstacles,options);
 if(issues.length)throw Error('Arm pose: '+issues.join(', '));
 return arm
}
