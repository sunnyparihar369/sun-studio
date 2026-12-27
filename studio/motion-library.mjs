// These procedures run entirely inside the same deterministic shot sandbox.
// Their only output is validated geometry, so existing players can read the tracks.
export const library=`
function segment(a,b,w,color,kind='cylinder',glow=0){
 const [x,y,z]=a.map((n,i)=>b[i]-n),l=Math.hypot(x,y,z);
 if(l<.0001)return;
 shape(kind,a[0]+x/2,a[1]+y/2,a[2]+z/2,w,l,w,color,Math.atan2(z,y),0,Math.atan2(-x,Math.hypot(y,z)),glow);
}
function surface(u,v,point,color){
 const triangles=[];
 for(let i=0;i<u;i++)for(let j=0;j<v;j++){
  let a=point(i/u,j/v),b=point((i+1)/u,j/v),c=point((i+1)/u,(j+1)/v),d=point(i/u,(j+1)/v);
  triangles.push(...a,...b,...c,...a,...c,...d);
 }
 mesh(triangles,color);
}
// The nose faces local -Z. Each axle has independent steering and roll.
function coupe(travel,paint='#ed4820',steering=0,brake=0){
 const dark='#121725',rubber='#171a24',metal='#94a7bb',glass='#243652';
 const shell=[[-2.36,.76,.43],[-2.22,.94,.65],[-1.44,1,.78],[-.9,.97,.805],[.5,.96,.82],[1.35,1.04,.89],[2.14,.99,.74],[2.27,.84,.62]];
 const glasshouse=[[-1.06,.84,.77],[-.29,.69,1.233],[.5,.705,1.24],[1.52,.84,.77]];
 function panel(rows,base,color){
  surface(rows.length-1,6,(u,v)=>{
   const [z,w,h]=rows[Math.round(u*(rows.length-1))];
   const [x,y]=[[-1,0],[-1,.63],[-.91,.94],[0,1],[.91,.94],[1,.63],[1,0]][Math.round(6*v)];
   return [x*w,mix(base,h,y),z];
  },color);
 }
 panel(shell,.19,paint);panel(glasshouse,.67,glass);
 const box=(x,y,z,w,h,d,c)=>shape('round',x,y,z,w,h,d,c);
 box(0,.26,0,1.92,.25,4.36,dark);box(0,1.22,.088,1.28,.075,.86,paint);
 box(0,.19,-2.19,2.01,.086,.45,dark);box(0,.38,-2.26,1.55,.245,.19,dark);
 box(0,.53,2.18,1.89,.4,.17,dark);box(0,1.07,1.97,2.08,.061,.28,dark);
 for(const side of [-1,1]){
  segment([side*.8,.747,-1.07],[side*.64,1.24,-.29],.068,paint);
  segment([side*.65,1.24,.48],[side*.82,.8,1.5],.117,paint);
  box(.626*side,.462,2.308,.154,.053,.054,'#dedeca');
  box(.936*side,.29,1.892,.164,.143,.522,paint);
  box(.962*side,.32,-1.773,.125,.16,.501,paint);
  box(.993*side,.49,.69,.065,.157,.343,dark);
  box(.984*side,.715,.237,.032,.04,.183,metal);
  box(.99*side,.225,.01,.095,.109,2.53,dark);
  box(.94*side,.911,-.665,.249,.108,.19,paint);
  box(.68*side,.92,1.975,.049,.3,.16,dark);
  shape('round',.647*side,.565,-2.257,.489,.095,.129,'#b3edff',-.08,-side*.22,0,2);
  shape('round',.56*side,.627,2.275,.73,.07,.045,'#ff1f13',0,0,0,1+3*brake);
  for(const z of [-1.434,1.44]){
   begin(.956*side,.36,z,0,z<0?steering:0);
   shape('cylinder',0,0,0,.72,.259,.72,rubber,0,0,PI/2);
   shape('cylinder',.136*side,0,0,.524,.028,.524,'#303645',0,0,PI/2);
   begin(side*.155,0,0,-wheel(travel,.36),0,0);
   for(let j=0;j<5;j++)shape('box',0,0,0,.026,.489,.027,metal,j*PI/5);
   end();end();
  }
 }
}
// Tail deformation propagates through the body before it reaches the flukes.
function whale(phase,back='#315b71',belly='#b1c5c3'){
 const wave=u=>.6*u*u*sin(phase-5*u);
 function skin(start,c){
  surface(13,5,(u,v)=>{
   const theta=start+PI*v;
   const r=.88*Math.pow(Math.max(0,sin(PI*Math.pow(u,.64))),.53)*(1-.71*u)+.045;
   return [6*u-3,wave(u)+r*sin(theta),1.18*r*cos(theta)];
  },c);
 }
 skin(0,back);skin(PI,belly);
 for(const d of [-1,1]){
  const a=[2.52,wave(.92),.01*d],b=[3.11,wave(1),.075*d],c=[3.62,wave(1)+.15,1.32*d],e=[2.99,wave(1),.94*d];
  mesh([...a,...b,...c,...a,...c,...e],back);
  for(let i=0;i<8;i++){
   const u=.204+i*.049,a=PI*.08+.137*sin(i*6);
   const r=.88*Math.pow(sin(PI*Math.pow(u,.64)),.53)*(1-.71*u)+.045;
   shape('sphere',6*u-3,wave(u)+r*sin(a),1.165*r*cos(a)*d,.047,.033,.062,'#88b5c1');
  }
  const f=[-1.1,wave(.32)-.15,.54*d],g=[-.55,-.29,.51*d],h=[.41,-.6+.29*sin(phase),1.76*d];
  mesh([...f,...g,...h],belly);
  shape('sphere',-2.02,.033,.86*d,.187,.147,.128,'#0d2330');
  shape('sphere',-2.043,.065,.918*d,.037,.037,.037,'#fbffff',0,0,0,1);
 }
 mesh([.74,wave(.62)+.29,0,1.1,wave(.69)+.53,0,1.19,wave(.7)+.26,0],back);
}
// Fixed support feet, articulated lead/rear limbs, two-handed grip and swept scarf.
// A blade endpoint in world coordinates lets two fighters share a precise contact.
function fencer(x,dir,reach,crouch,tip,accent,coat='#26324e'){
 const point=(a,y,z=0)=>[x+dir*a,y,z],hip=point(.13*reach,.86-crouch);
 const shoulder=point(.08+.33*reach,1.366-crouch),grip=point(.37+.51*reach,1.04+.22*reach-crouch,.055);
 const ball=(p,w,h,d,c)=>shape('sphere',...p,w,h,d,c);
 for(const side of [-1,1]){
  const foot=point(side*.352,.083,side*.166);
  const knee=point(.175+side*.188+.34*crouch,.475-crouch*.5,side*.17);
  segment(hip,knee,.209,coat,'round');segment(knee,foot,.133,'#232238','round');
  ball(foot,.321,.158,.16,'#141627');
  const upper=[shoulder[0],shoulder[1],side*.19],elbow=point(.19+.258*reach,.923-crouch,side*.296);
  segment(upper,elbow,.164,coat,'round');segment(elbow,grip,.106,'#383c50');
  ball(upper,.23,.19,.17,coat);
 }
 segment(hip,shoulder,.42,coat,'round');
 ball(hip,.365,.19,.444,'#131629');
 const head=point(.118+.361*reach,1.602-crouch);
 ball(head,.353,.436,.339,'#15192b');
 ball([head[0]+dir*.105,head[1]-.018,0],.202,.231,.298,'#bc8375');
 shape('round',head[0]+dir*.13,head[1]+.027,0,.173,.055,.321,'#19182b');
 ball([head[0],head[1]-.156,0],.41,.184,.4,accent);
 for(let j=0;j<5;j++){
  const p=i=>[head[0]-dir*(.14+i*.157),head[1]-.155+.071*sin(seconds*8-i*.9)+.054*i*reach,.105];
  segment(p(j),p(j+1),.08-j*.009,accent,'round');
 }
 ball(grip,.146,.143,.144,'#191628');

 const vx=tip[0]-grip[0],vy=tip[1]-grip[1],n=Math.hypot(vx,vy)||1;
 const edge=[grip[0]+vx*.94/n,grip[1]+vy*.94/n,.055];
 segment(grip,edge,.03,'#e0faff','box',.82);
 segment(grip,[grip[0]-vx*.17/n,grip[1]-vy*.17/n,.055],.053,'#161629');
 segment([grip[0]-vy*.11/n,grip[1]+vx*.11/n,grip[2]],[grip[0]+vy*.11/n,grip[1]-vx*.11/n,grip[2]],.039,accent);
}
`;
export const libraryGuide='Reusable procedural models: segment([x,y,z],[x,y,z],width,color), coupe(distance,paint,steeringRadians,brake01) faces -z, length 4.6m, combine with begin/end. whale(phaseRadians,backColor,bellyColor) swims toward -x, length 6.6m. fencer(x,dirSign,reach01,crouchMeters,bladeTipXYZ,accent,coat) stands with locked feet facing along X. Supply endpoints that meet at contact.';
