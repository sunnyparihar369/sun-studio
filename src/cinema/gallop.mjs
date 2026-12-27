// The three grounded runs in Nine Lives. Units here are the cat's local
// drawing units, except for track positions and planted contacts (stage px).
const {sin,cos,PI,atan2,hypot,sqrt,min,max}=Math;
const turn=2*PI,wrap=x=>x-Math.floor(x);
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
export const branchY=(x,f)=>416-.132*x+28*sin(.005*x+2.8*f/149);

function roofY(x,f){
 // Upper envelope of the two overlapping triangular roof faces.
 const d=490*wrap((x+10*f-71)/490);
 return 343+min(d*69/312,(490-d)*68/242);
}
const tracks={
 2:{period:15,travel:10+166/99,x:f=>249+166*f/99,k:()=>1.04,ground:roofY},
 6:{period:18,travel:(493+293)/149,x:f=>222+293*f/149,k:()=>.94,ground:(x,f)=>branchY(x,f)-19},
 // Use the foreground tracking speed at pavement depth, ahead of the railing.
 7:{period:14,travel:19+252/149,x:f=>249+252*f/149,k:f=>1.25+.16*sin(PI*f/149),ground:()=>419}
};

// Cubic between poses, with tangents expressed per stride. This lets a
// returning paw match the ground velocity before taking the cat's weight.
function spline(t,keys){
 for(let i=1;i<keys.length;i++){
  const [a,x,v]=keys[i-1],[b,y,w]=keys[i];
  if(t>b)continue;
  const d=b-a,q=(t-a)/d;
  return lerp(x,y,smooth(q))+d*q*(1-q)*((1-q)*v-q*w)
 }
 return keys.at(-1)[1]
}
// In flight the pads follow the body. Blend back to the true surface
// at either end, so a roof peak cannot drag a tucked paw across the ribs.
const foreY=[[.21,64,0],[.36,44,-81],[.47,37,0],[.615,43,0],[.81,27,0],[.94,45,165],[1,60,0]];
const hindY=[[.21,61,0],[.34,37,-131],[.458,24,0],[.66,39,37],[.81,44,31],[1,62,0]];
const foreRoll=[[.21,.08,1],[.38,1.38,2],[.54,1.59,-1],[.76,.18,-5],[.90,-.27,.2],[1,0,0]];
const hindRoll=[[.21,-.12,-2],[.32,-.75,0],[.56,-.04,2],[.76,.89,0],[.94,-.04,0],[1,0,0]];
const hockAngle=[[0,.78,1.2],[.15,1,2.4],[.21,1.38,9],[.33,2.77,4],[.435,2.98,0],
 [.565,2.4,-7],[.70,1,-8],[.84,.48,0],[1,.78,1.2]];
const stance=.21;
function step(track,f,x,k,front,near,bodyY,angle){
 // The far forepaw leads the catch. The near hind paw lands first in
 // recovery. There are two distinct suspension intervals per gallop.
 const offset=front?(near?0:-.118):(near?.336:.454);
 const age=wrap(f/track.period-offset+1e-10);
 const land=front?(near?90:72):(near?-32:-13);
 const reach=front?(near?144:125):(near?-146:-123);
 const speed=track.travel*track.period;
 const planted=age<=stance;
 // Plant in world coordinates, including the push-in on the street.
 const plantScale=track.k(f-age*track.period);
 const nextScale=track.k(f+(1-age)*track.period);
 const start=land*plantScale-speed*stance;
 const end=land*nextScale;
 const dx=planted?land*plantScale-speed*age:spline(age,front?[
  [stance,start,-speed],[.405,-19*k,0],[.588,30*k,574*k],
  [.802,reach*k,0],[.93,end+.11*speed,-2.4*speed],[1,end,-speed]
 ]:[
  [stance,start,-speed],[.412,reach*k,0],[.64,-83*k,516*k],
  [.85,(near?-8:9)*k,0],[1,end,-speed]
 ]);
 const flight=smooth((age-stance)/.145)*smooth((1-age)/.134);
 const roll=planted?0:spline(age,front?foreRoll:hindRoll)*smooth((age-stance)/.07);
 const contact=x+dx;
 const ground=track.ground(contact,f);
 const pitch=atan2(track.ground(contact+6,f)-track.ground(contact-6,f),12);
 const pad=lerp(7.6,6.25,flight);
 const pitchPad=lerp(pitch,angle,flight)+roll;
 const radius=hypot(pad*cos(pitchPad),11.3*sin(pitchPad));
 const strideY=spline(age,front?foreY:hindY)+(near?0:5);
 const target=bodyY+(k*strideY+dx*sin(angle))/cos(angle);
 // Clear a ridge or the rising branch even during a compact recovery.
 const lift=flight*max(9,(ground-target)/k-radius);
 return {age,front,near,planted,lift,pad,angle:pitchPad,x:contact,y:ground-k*(lift+radius),ground,
  plantX:x+land*plantScale-speed*age};
}

// Solve shoulder → elbow → wrist or hip → knee → hock. The two kinds of
// joints bend in opposite directions. Keep the bend continuous at reach.
function joint(a,b,upper,lower,direction){
 const dx=b[0]-a[0],dy=b[1]-a[1],dist=max(.01,hypot(dx,dy));
 const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
 // Round the last part of the extension so the joint doesn't snap
 // straight as the wrist reaches the edge of its range.
 const bend=direction*sqrt(max(0,upper*upper-along*along))*smooth((upper+lower-dist)/12);
 // A folded limb can have several valid projections in profile. Guide it
 // through recovery with a bent elbow behind or a knee in front of the hip.
 const weight=smooth((dist-23)/44);
 const jointX=lerp(-direction*23,(along*dx-bend*dy)/dist,weight);
 const jointY=lerp(22,(along*dy+bend*dx)/dist,weight);
 return [a[0]+jointX,a[1]+max(direction===1?9:6,jointY)]
}

export function gallopPose(chapter,f){
 const track=tracks[chapter],k=track.k(f),x=track.x(f);
 const phase=wrap(f/track.period+.118),s=phase*turn;
 const a=track.ground(x-62*k,f),b=track.ground(x+62*k,f);
 const angle=atan2(b-a,124*k);
 const height=spline(phase,[[0,73,-112],[.157,60,0],[.385,75,0],[.588,59,0],[.843,85,0],[1,73,-112]]);
 const y=.35*track.ground(x,f)+.325*(a+b)-height*k;
 const extension=.5+.5*cos(s-.86*turn);
 const hip=[-37-27*extension,-1-8*sin(s-.22)];
 const shoulder=[45+16*extension,5*sin(s+.44)];
 const feet=[];
 for(const near of [false,true])for(const front of [false,true]){
  const paw=step(track,f,x,k,front,near,y,angle);
  const X=(paw.x-x)/k,Y=(paw.y-y)/k;
  // Invert the body transform so the paws land on the actual surface.
  const toe=[X*cos(angle)+Y*sin(angle),Y*cos(angle)-X*sin(angle)];
  const root=front?shoulder:hip;
  const bend=front?paw.angle-angle+.61:spline(paw.age,hockAngle);
  const anchor=front?[toe[0]-15*cos(bend),toe[1]-15*sin(bend)]:
    [toe[0]-25*cos(bend),toe[1]-21*sin(bend)-2];
  const mid=front?joint(root,anchor,34,37,1):joint(root,anchor,38,40,-1);
  feet.push({...paw,root,mid,anchor,toe})
 }
 return {x,y,k,s,angle,hip,shoulder,extension,feet}
}

export function drawGallop(g,pose,style){
 const {put,back,line,poly,oval,dot,face}=g;
 const {x,y,k,s,angle,hip:[hx,hy],shoulder:[sx,sy],extension,feet}=pose;
 const {ink,cream,far,rim='#423d58'}=style;
 put(x,y,k,angle);
 // Stagger the tail behind the hip and let the spine gather under the head.
 const arch=24*(1-extension),wave=sin(s-.65);
 line([hx,hy,[hx-67,hy+5,hx-63,-63+22*wave,hx-110,-42+17*wave],
   [hx-130,-32+21*wave,hx-154,-12+23*wave,hx-171,-36+26*sin(s-1.45)]],ink,15);
 dot(hx-171,-36+26*sin(s-1.45),7.6,cream);
 function limb(foot){
  const {root,mid,anchor,toe,front,near}=foot,col=near?ink:far;
  // A tapered muscular thigh, narrower shin, then the short wrist/ankle.
  for(const [a,b,r,t] of [[root,mid,front?13:19,front?9:11],[mid,anchor,front?9:11,6.6],[anchor,toe,6.6,6.1]]){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=max(.01,hypot(dx,dy));
   const nx=-dy/len,ny=dx/len;
   poly([a[0]+nx*r,a[1]+ny*r,b[0]+nx*t,b[1]+ny*t,
    b[0]-nx*t,b[1]-ny*t,a[0]-nx*r,a[1]-ny*r],col);
   dot(...a,r,col);dot(...b,t,col)
  }
  oval(...toe,11.3,foot.pad,cream,col,1.5,foot.angle-angle)
 }
 limb(feet[0]);limb(feet[1]);
 poly([hx-26,hy,[hx-21,hy-35-arch,sx-44,sy-28-arch,sx+11,sy-26],
  [sx+43,sy-15,sx+28,sy+24,sx,sy+22],
  [sx-38,sy+16-arch*.54,hx+37,hy+12-arch*.5,hx,hy+26],
  [hx-23,hy+28,hx-30,hy+11,hx-26,hy]],ink);
 oval(hx,hy,29,27,ink);
 line([hx-4,hy-21-arch*.29,[hx+21,hy-32-arch*.84,sx-28,sy-26-arch*.65]],rim,2);
 limb(feet[2]);limb(feet[3]);
 put(sx-59,sy);
 poly([46,-19,88,-18,85,13,70,25,65,17,58,22],cream);
 line([53,-17,72,6],'#f32929',6);dot(68,7,4,'#ffbf3e');
 face(87,-22-.42*sy,.69,.02+.047*cos(s)-angle*.53,.73,1,style,-.23);
 back();back()
}
