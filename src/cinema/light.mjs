// Procedural astronomical and marine studies. The only persistent data is
// a seeded terrain field. Every frame is independently seekable in Sun Studio.
const {sin:S,cos:C,exp:E,pow:P,sqrt:Q,abs:A,PI,min,max,floor:F}=Math, tau=2*PI;
const clamp=x=>max(0,min(1,x)),lerp=(a,b,x)=>a+(b-a)*x;
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
function stream(x){
 return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296);
}
function ellipse(c,x,y,w,h,color){
 c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=color;c.fill();
}
function haze(c,x,y,w,h,rgb,a){
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 for(const [u,v] of [[0,1],[.18,.68],[.46,.27],[.72,.08],[1,0]])g.addColorStop(u,'rgba('+rgb+','+v*a+')');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
let terrain;
function planet(){
 if(terrain)return terrain;
 const rand=stream(234565),tex=Float32Array.from({length:65536},rand);
 function n(x,y){
  const i=F(x),j=F(y),u=smooth(x-i),v=smooth(y-j);
  const k=(i&255)+((j&255)<<8);
  return lerp(lerp(tex[k],tex[(k+1)&65535],u),lerp(tex[(k+256)&65535],tex[(k+257)&65535],u),v)
 }
 const m=new Float32Array(2048*1024),town=new Float32Array(m.length);
 for(let y=0;y<1024;y++)for(let x=0;x<2048;x++){
  const i=y*2048+x;
  let u=x/214,v=y/170,dx=n(u,v)*.53+n(3*u,v*3)*.09,dy=n(v,u+15)*.47;
  let a=u+dx,b=v+dy,z=0,r=.49;
  for(let k=0;k<8;k++){
   z+=n(a,b)*r;r*=.57;const j=1.74*a-1.1*b;b=1.1*a+1.74*b;a=j;
  }
  m[i]=smooth((z-.46)*3.2)*(.71+.29*n(77*u,69*v))*.92+.08*n(9*u,9*v);
 }
 // Island chains, road corridors and their agglomerations.
 function light(x,y,p){
  x=F(x);y=F(y);
  if(x<4||x>2043||y<4||y>1019)return;
  const i=y*2048+x;town[i]+=p;
  for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++)
   town[i+j*2048+k]+=p*.15/(.85+j*j+k*k)
 }
 for(let j=0;j<122;j++){
  let x=120+rand()*1800,y=80+850*rand();
  const u=.35+rand()**3*1.6;
  for(let a=0;a<10;a++){
   let xx=x,yy=y,h=rand()*tau;
   for(let k=0;k<60*u;k++){
    h+=.49*(rand()-.5);xx+=1.64*C(h);yy+=1.64*S(h);
    if(rand()>.43)light(xx,yy,rand()*.41);
    if(rand()<.047||k===0)for(let b=0;b<42;b++){
     const l=rand()**2*19,t=rand()*tau;
     light(xx+C(t)*l,yy+S(t)*l*.64,rand()**2*u*.79);
    }
   }
  }
 }
 return terrain=[m,town]
}
function orbit(c,w,h,t){
 const [m,town]=planet(),W=c.canvas.width,H=c.canvas.height;
 const sx=W/w,sy=H/h,vert=h>w;
 const plate=c.createImageData(W,H),data=plate.data;
 const bank=-.19+.28*smooth(t),fall=h*(.66-.31*t),R=vert?970:1170-240*t;
 const sunX=w*(.38+.22*t),rise=-11+40*smooth((t-.065)/.87),cx=w*.54;
 const edge=x=>fall+bank*(x-cx)+R-Q(R*R-(x-cx)**2);
 const sunY=edge(sunX)-rise,day=smooth((rise+16)/32);
 const r=stream(136);
 const vx=1/sx,vy=1/sy;
 for(let i=0;i<W;i++){
  const x=i*vx,ey=edge(x),dx=x-sunX,l=E(-A(dx)/152);
  const rays=E(-A(dx)/37),u=(x-cx)/w;
  let p=i*4;
  for(let j=0;j<H;j++,p+=W*4){
   const y=j*vy,d=y-ey,k=r()*2.6-1.3;
   let red=0,green=0,blue=0;
   if(d<0){
    const limb=E(d/6.2),outer=E(d/27),arc=E(d/1.48);
    const spill=(.08+day)*l*E(d/65);
    red=2+16*limb+215*arc+spill*192;
    green=4+108*limb+21*outer+131*arc+spill*77;
    blue=10+204*limb+74*outer+76*arc+spill*35;
   }else{
    // Orthographic depth into a curved globe, with forward flight and
    // a second shear over the clouds. Interpolate between ground samples.
    const dep=Q(max(0,d*(2*R-d)));
    const X=1010+(x-cx)*1.48+dep*.19-t*218,Y=19+dep*.91+t*128;
    const ix=F(X),iy=F(Y),a=X-ix,b=Y-iy;
    const id=(iy&1023)*2048+(ix&2047),ii=(id+2048)&2097151;
    const city=lerp(lerp(town[id],town[(id+1)&2097151],a),lerp(town[ii],town[(ii+1)&2097151],a),b);
    const idx=(id+F(59*t))&2097151,cloud=m[idx],bump=cloud-m[(idx-4096)&2097151];
    const glint=day*(.15*l+.85*rays)*E(-d/112);
    const atm=E(-d/26),hot=E(-d/4),v=E(-d/275);
    const lamps=min(city,3.5)*(1-.87*cloud)*(1-atm*.6)*1.44;
    const light=max(0,cloud*.5+bump*2.1)*(.24+.76*v);
    red=2+hot*103+9*atm+light*30+lamps*244+glint*(105+light*202);
    green=6+hot*104+42*atm+light*52+lamps*132+glint*(54+light*126);
    blue=15+hot*82+111*atm+light*89+lamps*51+glint*light*56;
   }
   data[p]=red+k;data[p+1]=green+k;data[p+2]=blue+k;data[p+3]=255;
  }
 }
 c.putImageData(plate,0,0);
 c.globalCompositeOperation='lighter';
 const rand=stream(57876);
 for(let n=0;n<2600;n++){
  const depth=rand()**5,x=rand()*(w+80)-48+31*t,y=rand()*h*.75-t*16-(x-cx)*.065*t;
  const z=depth*smooth((edge(x)-y)/36);
  if(z<.022)continue;
  c.globalAlpha=z*(.58+.21*C(4*t+21*x));ellipse(c,x,y,.27+depth*.46,.27+depth*.46,'#b7ddff');
  if(depth>.967){haze(c,x,y,5,5,'108,159,255',.4);ellipse(c,x,y,2.6,.15,'#83b8ff')}
 }
 c.globalAlpha=1;
 const q=smooth((rise+11)/22);
 if(q>0){
  const y=min(edge(sunX),sunY),f=.65+.35*S(t*PI);
  haze(c,sunX,y,420,195,'255,94,21',.64*q);
  haze(c,sunX,y,137,114,'255,123,33',.99*q);
  haze(c,sunX,y,58,52,'255,194,88',q);
  haze(c,sunX,y,470,5,'255,142,60',q*f*.75);
  haze(c,sunX,y,134,2,'255,252,204',q);
  c.save();c.translate(sunX,y);c.rotate(bank*.65);
  for(let j=0;j<16;j++){
   c.rotate(PI/16);
   haze(c,0,0,(j%4===3?134:58)*f,1.18,'255,205,126',(j%4===3?.42:.17)*q)
  }
  c.restore();
  if(rise>-9){
   c.save();c.beginPath();c.rect(sunX-24,edge(sunX)-50,48,51);c.clip();
   ellipse(c,sunX,sunY,11,11,'#fffde7');c.restore()
  }
  for(const a of [1.45,1.64,2.38,2.45,-.76])haze(c,sunX+a*(w/2-sunX),y+a*(h/2-y),17*a*a,9*a*a,'89,116,200',q*.135);
 }
}
// Project a pulsating bell. The rim and all attachment points share
// the same phase. Each trailing arm lags the last muscle contraction.
function nettle(c,x,y,k,tilt,time,warm,hero){
 c.save();c.translate(x,y);c.rotate(tilt);c.scale(k,k);
 const rand=stream(36935),s=time*2.32,z=.5-.5*C(s),R=145-32*z,H=96+31*z;
 const rgb=(a,b)=>a.map((x,i)=>Math.round(lerp(x,b[i],warm))).join(',');
 const coral=rgb([40,130,255],[255,69,6]),pale=rgb([108,224,255],[255,195,83]),
  white=rgb([194,248,255],[255,241,187]),violet=rgb([93,43,201],[192,27,8]);
 const ink=(rgb,a)=>'rgba('+rgb+','+a+')';
 const path=(p,color,width)=>{
  c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 };
 function bell(u,v){
  const l=S(v*1.73),f=v**6;
  const radius=R*l*(1+f*(.054*C(14*u+s*.5)+.022*C(28*u-s))+.012*S(u*6-v*4+s));
  const depth=radius*S(u),q=840/(840-depth);
  return [q*radius*C(u),q*(-H*C(v*1.73)+depth*.232+f*(6*C(14*u+.5*s)+3*S(u*32+s)+4*S(5*u+s)))]
 }
 const density=hero?1:.34;
 c.globalCompositeOperation='lighter';
 haze(c,0,8,356,297,coral,.21);
 haze(c,0,-21,210,157,violet,.27);
 // Long fine feeding threads in orbital depth order.
 for(let j=0;j<76*density;j++){
  const a=j*2.399+time*.081,behind=S(a),origin=bell(a,.98),p=[];
  const length=103+rand()**.6*414,tension=rand(),phase=rand()*6;
  for(let m=0;m<=110;m++){
   const v=m/110,L=v*length,b=s-v*4.5;
   const roll=8*S(v*11-b+phase)+12*C(v*5-b*1.1+phase);
   const spread=1-v*.59+.07*S(b)*v;
   p.push(origin[0]*spread+v*(roll+38*S(b*.71+a*.2)+36*behind-95*v)+13*S(10*v-s+phase)*S(PI*v),
          origin[1]+L*(.928+.046*S(b))+v*(18*S(phase-s+v*9)+27*behind))
  }
  const alpha=.15+.35*tension;
  if(hero&&j%7===0)path(p,ink(coral,.105),3.7);
  path(p,ink(j%4?pale:coral,alpha),.32+tension*.58);
  if(j%6===0)for(let i=6;i<200;i+=8)ellipse(c,p[i],p[i+1],.69,.92,ink(white,.85))
 }
 // Frilled oral arms, modelled as helices with a folded membrane.
 for(let j=0;j<7;j++){
  const phase=j*2.399+time*.12,a=C(phase),b=S(phase);
  const length=171+rand()*184;
  for(let strand=0;strand<14*density;strand++){
   const p=[],u=strand/14;
   for(let m=0;m<=143;m++){
    const v=m/143,bend=s-4.56*v,theta=phase+v*18-bend*.81,
      r=18*(1-.68*v)*(1+.23*C(38*v+phase))+5,
      fold=r*(.19+.86*u)*(.83+.17*S(125*v+phase+3*u-s*1.74)),
      mid=a*(29+16*v)+32*S(6*v+phase-s*.68)*v+24*v*S(bend*.66)-66*v*v;
    p.push(mid+fold*S(theta)+u*3*S(225*v+phase-s),
     -20+v*length+18*b+v*17*C(bend+phase)+fold*C(theta)*.65+u*2*S(167*v+s))
   }
   path(p,ink(strand%5===0?pale:coral,strand===13?.52:.112),strand===13?1:.8)
  }
 }
 haze(c,0,52,122,204,coral,.33);
 const shell=c.createRadialGradient(0,-15,10,0,-9,R*1.06);
 for(const [r,a] of [[0,.22],[.42,.11],[.74,.34],[.96,.57],[1,.14]])shell.addColorStop(r,ink(r<.74?violet:coral,a));
 c.beginPath();
 for(let i=0;i<=120;i++)c.lineTo(...bell(i<60?PI:0,A(i-60)/60));
 for(let i=0;i<=230;i++)c.lineTo(...bell(PI*i/230,1));
 c.closePath();c.fillStyle=shell;c.fill();
 for(let i=0;i<3;i++){
  const p=[];for(let j=0;j<=150;j++)p.push(...bell(j<75?PI:0,A(j-75)/75));
  path(p,ink(i?coral:white,[.92,.3,.15][i]),[1.2,4,12][i])
 }
 // Radial canals, finer capillary branches and luminous flecks.
 for(let j=0;j<100*density;j++){
  const a=j/100*tau+time*.086,p=[];
  for(let l=0;l<=64;l++){
   const v=l/64,u=a+.016*S(16*v+4*a+s)+.063*C(v*6+2*a+s)+.007*S(v*71+2*a);
   const [x,y]=bell(u,v);
   p.push(x,y);
   if(rand()<.28&&v>.22){
    const d=rand()**5*1.54+.18;
    ellipse(c,x,y,d,d*.83,ink(j%2?white:coral,.24+.59*rand()));
   }
   if(hero&&j%5===0&&l%5===0&&v>.43){
    const b=[x,y];for(let r=1;r<=5;r++)b.push(...bell(u+.022*r+.012*S(r*4+a),min(1,v+.015*r)));
    path(b,ink(pale,.23),.63)
   }
  }
  if(j%5===0)path(p,ink(coral,.23),4);
  path(p,ink(j%5===0?pale:coral,j%5===0?.78:.22),j%5===0?1.06:.57)
 }
 for(let n=0;n<27*density;n++){
  const p=[],v=1-.002*n-.00078*n*n;
  for(let j=0;j<=308;j++)p.push(...bell(j/308*tau,v+.006*S(j*.89+s+n*.6)));
  if(n===0)path(p,ink(coral,.39),8);
  path(p,ink(n<2?white:n%3?coral:pale,n<2?.78:.24*(1-n/28)),n===0?1.66:.69)
 }
 for(let j=0;j<14;j++){
  const [x,y]=bell(j*tau/14-s/28,.97);
  haze(c,x,y,17,11,coral,.74);
  ellipse(c,x,y,1.7,1.48,ink(white,.93))
 }
 haze(c,0,-H*.54,R,H*.46,coral,.24);
 haze(c,-R*.27,-H*.91,69,18,pale,.31);
 c.restore()
}
function medusa(c,w,h,t,warm){
 const tall=h>w,time=9*t,rand=stream(723647);
 const ocean=c.createLinearGradient(0,0,w*.32,h);
 ocean.addColorStop(0,'#0b455b');ocean.addColorStop(.46,'#03182b');ocean.addColorStop(1,'#010511');
 c.fillStyle=ocean;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 haze(c,w*.33,-59,w*.67,h*.6,'27,137,165',.47);
 for(let j=0;j<42;j++){
  c.save();c.translate(w*(.13+.47*rand())+14*S(j+time*.5),-40);c.rotate(.37+.21*rand());
  haze(c,0,0,3+rand()**3*64,h*(.46+rand()),'43,166,214',.078*rand());
  c.restore();
 }
 c.globalAlpha=.25;nettle(c,w*.88,h*(.73-t*.29),.27,-.21,3+time*.72,0,false);
 c.globalAlpha=.18;nettle(c,w*.125,h*(.46-t*.21),.20,.4,time*.62,.05,false);
 c.globalAlpha=.11;nettle(c,w*.21,h*(.93-t*.2),.41,.56,5+time*.89,.33,false);
 c.globalAlpha=1;
 const x=w*((tall?.47:.41)+t*(tall?.14:.258)),y=h*((tall?.44:.50)-.145*t)+12*S(2.32*time+.69);
 const zoom=1+.29*S(t*PI)+.1*t;
 nettle(c,x,y,zoom*(tall?1.09:1),.41+.16*S(time*.69-1.2),time,warm,true);
 for(let i=0;i<1120;i++){
  const speed=rand(),d=rand()**5,
   x=(rand()*w+14*time*speed+8*S(i+time*.65))%w,
   y=(rand()*h+h-8*time*speed+5*S(time*.7+i))%h;
  const a=.04+.44*d;
  c.globalAlpha=a*(.72+.28*S(i+time*speed*3));
  if(i%37===0)haze(c,x,y,9,9,'87,212,255',.57);
  else ellipse(c,x,y,.23+d,.23+d,'#84dbff')
 }
}
export function drawStudy(c,w,h,name,t,warm){
 c.save();
 try{
  if(name==='orbit')orbit(c,w,h,t);
  else medusa(c,w,h,t,warm);
 }finally{c.restore()}
}
