// Nine Lives. All marks are drawn from geometry at the requested frame.
// Coordinates are in Sun Studio's 960-by-540 artwork space.
import {gallopPose,drawGallop,branchY} from './gallop.mjs';
const {sin:S,cos:C,PI,abs:A,sqrt:Q,max:M,min:N,floor:F}=Math,T=PI*2;
const clamp=t=>N(1,M(0,t)),u=(t,a,b)=>clamp((t-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t;
const ease=(t,a,b)=>{const p=u(t,a,b);return p*p*(3-2*p)};
const out=(t,a,b)=>1-(1-u(t,a,b))**3;
const rng=key=>()=>((key=Math.imul(1664525,key)+1013904223>>>0)/4294967296);
const ink='#11101b',bone='#fff1ce',scarlet='#f32929',lime='#e1f865';
let paper;
export function drawing(c){
 const put=(x,y,z=1,a=0,b=z)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(z,b)};
 const back=()=>c.restore();
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const end=(col,edge,width=1)=>{if(col){c.fillStyle=col;c.fill()}if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}};
 function oval(x,y,w,h,col,edge,l=1,rot=0){c.beginPath();c.ellipse(x,y,w,h,rot,0,T);end(col,edge,l)}
 const dot=(x,y,r,col,edge,l)=>oval(x,y,r,r,col,edge,l);
 function path(p,col,edge,l=1,close=false){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i++){
   const v=p[i];
   if(typeof v==='number')c.lineTo(v,p[++i]);
   else if(v.length===4)c.quadraticCurveTo(...v);
   else c.bezierCurveTo(...v)
  }
  if(close)c.closePath();
  end(col,edge,l)
 }
 const line=(p,col,width=1)=>path(p,null,col,width);
 const poly=(p,col,edge,l)=>path(p,col,edge,l,true);
 const stops=(g,colors)=>{colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g};
 const grad=(x,y,x2,y2,...cols)=>stops(c.createLinearGradient(x,y,x2,y2),cols);
 const glow=(x,y,w,h,col,falloff=1)=>{put(x,y,w,0,h);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(falloff,col.slice(0,7)+'00');rect(-1,-1,2,2,g);back()};
 function label(str,x,y,size,color,font='Impact',align='center',edge=null,width=2){
  c.font=size+'px "'+font+'",sans-serif';c.textAlign=align;c.textBaseline='middle';
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.strokeText(str,x,y)}
  c.fillStyle=color;c.fillText(str,x,y)
 }
 const clip=(p)=>{c.save();poly(p);c.clip()};
 function star(x,y,r,k,n,col,rot=0,edge,l=1){
  const p=[];
  for(let j=0;j<2*n;j++){const a=rot+PI*j/n;p.push(x+C(a)*(j%2?k:r),y+S(a)*(j%2?k:r))}
  poly(p,col,edge,l)
 }
 function dots(x,y,w,h,size,r,col){
  for(let i=0;i<h/size;i++){
   c.beginPath();for(let j=0;j<w/size;j++){const X=x+(j+i%2*.5)*size,Y=y+i*size;c.moveTo(X+r,Y);c.arc(X,Y,r,0,T)}end(col)
  }
 }
 function texture(surface,alpha=.2){
  if(!surface)return;
  if(!paper){
   paper=surface(384,384);const p=paper.getContext('2d'),bits=p.createImageData(384,384),d=bits.data,r=rng(378);
   for(let i=0;i<d.length;i+=4){const z=r();d[i]=d[i+1]=d[i+2]=z>.5?255:0;d[i+3]=A(z-.5)*255}p.putImageData(bits,0,0)
  }
  c.save();c.globalAlpha=alpha;c.fillStyle=c.createPattern(paper,'repeat');c.fillRect(-200,-100,1400,820);c.restore()
 }
 // The ball is wound in five bands. The loose strand remains in world space.
 function ball(x,y,r,a,outline=ink,color=scarlet){
  put(x,y,r/40,a);
  dot(0,0,40,color,outline,2.3);
  c.save();dot(0,0,39.65);c.clip();
  for(let k=0;k<5;k++){
   put(0,0,1,k*1.257+.7);
   for(let j=0;j<6;j++){
    const z=6+j*5.75;
    line([-45,z+14,[-14,z-16,17,z-8,49,z+15]],j%2?'#c01320':'#a51123',6);
    line([-45,z+14,[-14,z-16,17,z-8,49,z+15]],j%2?'#ff5840':color,4.5)
   }
   back()
  }
  c.restore();line([-32,-12,[-28,-23,-17,-29]],'#ffb26b',3);
  back()
 }
 const whitetip=(p,w,color,tip)=>{line(p,color,w);const v=p.at(-1);dot(v[4],v[5],w*.51,tip)};
 // The parallax of the pupils, muzzle and ears comes from the same turn.
 function face(x,y,k,a,look=0,open=1,style={},tilt=0){
  const dark=style.ink||ink,cream=style.cream||bone,eye=style.eye||lime;
  const edge=style.edge||dark,ear=style.ear||'#f9947c',side=look*7;
  put(x,y,k,a);
  for(const d of [-1,1]){
   put(d*33,-22,d,d*tilt,1);
   poly([-34,-12,14,-51,[21,-57,22,-45],27,22,-8,2],dark,edge,1.4);
   poly([-5,-13,15,-39,19,-3,9,-10,13,-4],ear);
   back()
  }
  poly([-59,0,[-60,-54,49,-63,58,-5],64,8,59,6,64,16,[41,41,12,44,-8,43],[-34,43,-61,22,-65,13],-59,14,-65,2],dark,edge,1.6);
  line([-40,-31,[-30,-41,-9,-43]],style.rim||'#343049',2);
  for(const d of [-1,1]){
   const X=side+23*d,Y=-2+3*d*look;
   put(X,Y,1,d*-.145);
   if(open<.16)line([-16,0,[0,9,16,0]],cream,2.8);
   else{
    const h=20*open;
    oval(0,0,18,h,eye);
    c.save();oval(0,0,18,h);c.clip();
    oval(look*8,0,8.5,18,'#0e0b17');
    dot(-3+look*8,-8,3.7,'#fffef0');dot(4+look*8,6,1.4,'#fff7ce');c.restore()
   }
   back()
  }
  put(side*1.75,0);
  poly([-6,17,[0,14,6,17],0,22],ear);
  line([-9,25,[-4,28,0,22],[5,28,10,24]],cream,1.5);
  for(const d of [-1,1]){
   put(0,0,d,0,1);
   for(let j=0;j<3;j++){
    const p=[27,14+j*4,[52,10+j*9,83-j*3,5+j*14]];
    line(p,dark,2.6);line(p,cream,1.05)
   }
   back()
  }
  back();back()
 }
 function sit(x,y,k,t,look,open,style={},lean=0){
  put(x,y,k);
  const d=style.ink||ink,b=style.cream||bone;
  whitetip([-25,-21,[-92,9,-178,-14,-146,-88],[-124,-136,-86+27*S(t),-79,-111+28*S(t),-63]],20,d,b);
  oval(-8,-52,61,50,d);oval(-40,-29,38,28,d);
  poly([-36,-95,[-25,-139,49,-139,46,-78],35,-17,-22,-11],d);
  poly([-20,-100,32,-103,32,-65,23,-68,20,-46,8,-54,1,-45],b);
  for(const i of [-1,1]){
   const X=i*24+9;line([X,-51,X+1,-11],d,20);oval(X+5,-7,17,8,b,d,1.3)
  }
  line([-20,-91,[4,-83,39,-93]],scarlet,6);dot(19,-83,6,'#ffc337',d,1.5);
  face(8+lean,-130+S(t)*2,k>.8?1:1.09,S(t*.7)*.055,look,open,style,.06*S(t*2.1));
  back()
 }
 // Four offset limb cycles. Shoulder and hip motion compress the spine on
 // recovery. In a leap the forelegs reach and both hind paws trail.
 function run(x,y,k,phase,leap=0,angle=0,style={}){
  const dark=style.ink||ink,cream=style.cream||bone,far=style.far||'#34324b';
  const stride=S(phase),stretch=mix(1+.13*stride,1.15,leap);
  const low=6*stride,arch=mix(21*(1-stride),3,leap);
  put(x,y,k,angle);
  whitetip([-53*stretch,-2,[-118,4,-119,-63+27*C(phase),-166,-45+24*C(phase)],[-180,-40+26*C(phase),-207,-14+32*C(phase+.83),-222,-42+33*S(phase)]],15,dark,cream);
  function leg(front,near){
   const sign=front?1:-1,z=front?62:-54;
   const p=phase+(near?0:-1.35)+(front?0:.28);
   const swing=mix(S(p),near?1:.72,leap),height=mix(C(p),.18,leap);
   const ax=z*stretch,ay=front?0:low;
   const toe=ax+sign*(62*swing+12),up=ay+mix(55+17*height-18*swing**2,18+(near?1:14),leap);
   const joint=ax+sign*(30*swing+(front?-11:24)),bend=ay+mix(25+height*8,8,leap);
   const col=near?dark:far;
   line([ax,ay,[ax+sign*6,ay+8,joint,bend]],col,23);
   line([joint,bend,[(joint+toe)/2+(front?0:-14),up-3,toe,up]],col,14);
   oval(toe+5,up,12,7.5,cream,col,1.3,-.07)
  }
  leg(true,false);leg(false,false);
  poly([-74*stretch,low,[-67,-29-arch,11,-28-arch,69*stretch,-29],[101,-9,77,28,50,23],[11,21-arch*.46,-26,11-arch*.39,-46,24+low],[-73,30+low,-83,7+low,-74*stretch,low]],dark);
  oval(-49*stretch,low,31,28,dark);
  line([-54,-20-arch*.55,[-15,-34-arch*.71,15,-26-arch*.44]],style.rim||'#423d58',2);
  leg(false,true);leg(true,true);
  poly([46,-19,88,-18,85,13,70,25,65,17,58,22],cream);
  line([53,-17,72,6],scarlet,6);dot(68,7,4,'#ffbf3e');
  face(83*stretch,-22-2*stride,.69,.02+.058*C(phase),.73,1,style,-.23);
  back()
 }
 return {put,back,rect,poly,oval,dot,path,line,grad,glow,clip,star,label,dots,texture,ball,face,sit,run}
}

function room(c,g,f){
 const {put,back,rect,poly,line,grad,oval,dot,star,label,ball,face,sit,run}=g;
 const t=f/30,a=ease(f,125,149),r=rng(19);
 rect(-30,-40,1020,620,'#f4ddac');
 // Modernist picture window with slatted sunlight and boomerang legs.
 rect(455,0,505,364,'#6abbb0');
 for(let i=0;i<27;i++){
  const x=467+r()*524,y=45+r()*241;
  poly([x,387,x,y,x+18+r()*35,y-9,x+31,392],i%3?'#449791':'#29777b');
  line([x+10,y+22,x+21,y+18],'#fee59d',3)
 }
 for(let x=431;x<984;x+=159)rect(x,0,16,376,'#fff7d0');
 rect(422,345,538,30,'#205859');
 for(let i=0;i<6;i++)poly([392,-10,408,-10,465+i*3,370,384-i*9,370],i%2?'#bd4a32':'#f16437');
 rect(0,377,984,185,'#cb774a');
 poly([485,376,914,376,703,551,95,551],'#ffc575');
 for(let j=0;j<5;j++)line([572+j*105,373,202+j*123,553],'#cc7b4e',7);
 for(let i=0;i<3;i++){
  put(144+i*78,124+25*S(i*2),1,i*.11-.05);rect(-34,-66,68,131,ink);rect(-31,-62,62,124,bone);
  oval(0,0,23,55,['#138782','#ea5831','#f6b73f'][i]);star(0,0,47,5,5,ink,PI/2);back()
 }
 line([56,274,36,420,47,420,87,268],ink,6);line([293,288,333,419,326,419,270,270],ink,5);
 poly([11,202,289,200,317,331,14,346],'#653037');
 rect(28,213,105,111,'#a64531');rect(139,212,151,106,'#86382d');
 for(let i=0;i<4;i++)line([166,237+i*19,270,235+i*19],'#291622',6);
 dot(76,257,33,ink);dot(76,257,26,'#f0945b');dot(76,257,13,ink);
 for(let i=0;i<14;i++){
  put(862,230,1,(r()-.51)*2);
  const h=70+r()*145;
  line([0,3,[9,-h*.34,0,-h]],'#30463d',2);
  oval(0,-h*.74,9+r()*13,h*.39,i%3?'#17565a':'#308575');
  line([0,-h*1.04,0,-h*.43],'#ffdf98',1);back()
 }
 poly([799,208,921,208,898,336,824,336],'#ff6338');line([829,329,812,413,866,329,903,406,891,325],ink,5);
 oval(445,462,382,65,'#127477');oval(445,459,359,57,null,'#f4c47f',3);
 for(let j=0;j<15;j++)line([128+j*40,447,146+j*40,467,162+j*40,446],'#309a91',2);
 const p=ease(f,48,106),xx=545+171*p+305*a;
 oval(374,451,156,20,'#09212c88');
 if(f<127)sit(369,454,1.29-.085*ease(f,112,126),t*2.3,.25+.61*p,1,{},12*p);
 else run(361+275*a,358-65*S(a*PI),1.15,a*6,1,-.18+a*.25);
 const y=415-60*A(S(PI*2*p))*(1-p);
 line([xx,y,[xx+61,492,xx+121,448,xx+142,431],[xx+192,388,xx+183,464,xx+246,449],[xx+298,437,839,432,1020,446]],'#d82d24',4.5);
 ball(xx,y,39,4*p+10*a);
 if(f<54){
  const z=1+.15*ease(f,0,51);
  rect(0,0,960,540,grad(0,0,960,540,'#fcce68','#ee724b'));
  for(let i=0;i<12;i++)star(r()*960,r()*540,5+r()*14,2,4,bone);
  face(477,298,7.05*z,-.045+S(t*4)*.02,.65*ease(f,19,32)-.18, .064+.936*out(f,5,13),{},.04);
  const x=150+708*ease(f,25,52);
  line([x,524,[x+46,490,x+268,547,1060,508]],scarlet,9);
  ball(x,542-93*S(PI*u(f,25,51)),113,f*.05,ink);
  if(f>12){put(480,85);c.globalAlpha=ease(f,12,21)*(1-ease(f,41,50));label('S U N   S T U D I O    P R E S E N T S',0,0,15,bone,'Arial');back()}
 }
}
function rooftops(c,g,f){
 const {put,back,rect,poly,line,oval,dot,ball,dots}=g;
 const r=rng(356),p=f/99,blue='#153c75',salmon='#ff664e',teal='#4394a8',sheet='#ffeabe';
 rect(0,0,960,540,sheet);
 dots(0,0,961,540,5,.61,'#db7456aa');
 for(let j=0;j<14;j++){
  const x=r()*1240-180-p*110,y=42+r()*125;
  oval(x,y,19+r()*69,2+r()*5,salmon)
 }
 for(let l=0;l<3;l++){
  const v=40+120*l*l;
  put(-p*v,0);
  for(let i=0;i<23;i++){
   const x=i*95-56,h=149+88*l+r()*77,clr=[salmon,teal,blue][l];
   const w=73+r()*45;
   rect(x,h,w,454,clr);
   if(i%2){rect(x+17,h-29,12,40,clr);line([x+w*.72,h,x+w*.72,h-64],clr,2);line([x+w*.72-16,h-48,x+w*.72+16,h-48],clr,2)}
   else poly([x-6,h+5,x+w*.5,h-44,x+w+5,h],clr);
   rect(x-5,h,w+10,5,blue+'bd');
   for(let n=0;n<5;n++)for(let k=0;k<3;k++)if(r()>.15)rect(x+10+k*22,h+15+n*31,13,r()*17+5,r()>.61?sheet:'#0f35625e');
  }
  back()
 }
 for(let i=0;i<12;i++){
  const x=896-206*p+i*16+65*S(i*13),y=52+i*8+17*S(i+p*4);
  line([x-15,y+5*S(f*.4+i),x,y,x+15,y+5*S(f*.4+i)],blue,2)
 }
 for(let j=0;j<6;j++){
  const x=j*490-141-f*10;
  poly([x-30,411,x+212,343,x+524,412,x+526,570,x-33,561],blue);
  for(let v=0;v<35;v++)line([x+v*14,424-64*S(v/35*PI),x+v*14+12,558],'#ff9262',2)
 }
 const bx=648+p*66,by=321-94*A(S(f*PI/27));
 line([bx,by,[bx+76,by+55,770,184,836,211],[908,242,811,324,814,264],[817,200,973,248,990,260]],'#c61425',5);
 ball(bx,by,34,f/4,blue);
 drawGallop(g,gallopPose(2,f),{ink:'#10264c',far:'#214c73',cream:sheet,eye:'#fbe56e',ear:salmon});
 const wire=68-30*p;
 line([0,wire,[468,wire+158,972,wire+21]],blue,2.2);
 for(let i=0;i<8;i++){
  const x=(i*245+178-595*p),y=wire+82*S(x/960*PI)+x*.019;
  put(x,y,1,.15*S(i+f*.18));
  if(i%2)poly([-43,-1,44,0,59,-144,-39,-133],salmon);
  else poly([-70,0,48,1,90,-163,-64,-110],blue);
  rect(-33,-9,5,20,sheet);rect(26,-9,5,20,sheet);back()
 }
}
function speed(g,r,x,y,rad,n,color){
 const {poly}=g;
 for(let i=0;i<n;i++){
  const a=r()*T,l=rad*(1+1.71*r()),w=r()*.031;
  poly([x+C(a)*l,y+S(a)*l,x+C(a-w)*1340,y+S(a-w)*1340,x+C(a+w)*1340,y+S(a+w)*1340],color)
 }
}
function manga(c,g,f){
 const {rect,line,put,back,poly,clip,face,run,ball,label,dots,oval}=g;
 const b='#100f14',w='#fffcf1',style={ink:b,far:'#363334',cream:w,eye:w,ear:'#837f83'},r=rng(50+F(f/4));
 rect(0,0,960,540,b);
 const expand=ease(f,36,56),l=376*(1-expand);
 if(f<55){
  clip([0,0,399,0,329,254,0,304]);rect(0,0,400,305,w);
  face(44-51*ease(f,0,20),138,6.15,-.28,.68,1,style);
  for(let i=0;i<36;i++)line([0,8*i,85+42*r(),8*i-24],w,1.3);
  back();
  if(f>12){
   clip([0,319,329,269,270,540,0,540]);rect(0,250,400,290,w);dots(0,255,356,290,4,1.23,b);
   put(146,444+119*(1-out(f,13,23)),1,-.17);
   line([-225,38,[-115,40,-61,34,0,-3]],b,86);
   oval(22,0,94,48,w,b,7);
   for(let i=0;i<3;i++)line([40+i*18,31-i*5,54+i*19,6-i*6],b,3);
   for(let i=0;i<3;i++)poly([91+i*8,8-i*13,152+i*4,5-i*21,96+i*10,1-i*18],w,b,2);
   back();back()
  }
 }
 clip([l*1.1,0,960,0,960,540,l*.764,540]);
 rect(0,0,960,540,w);
 dots(0,0,960,540,5,.93,'#29272a88');
 const q=u(f,30,99),x=475+104*q,y=314-78*S(q*PI),a=ease(f,71,97);
 speed(g,r,x,y,147,120,b);
 if(f<31){
  ball(690,276,102+f,1+f*.08,b);label('!',861,101,121,scarlet,'Impact','center',b,7)
 }else{
  for(let i=0;i<69;i++){
   const y=r()*540;line([0,y,78+r()*229,y-17],b,r()*3+.5)
  }
  run(x-43+91*expand,y,1.24+expand*.31,f*.33,1,-.44+q*.73,style);
  ball(763+133*a,189+106*q,53-q*12,f*.1,b)
 }
 back()
}

export function drawChase(c,w,h,index,t,surface){
 const g=drawing(c),frames=[150,100,100,100,150,150,150,150,150],f=Math.round(t*(frames[index-1]-1));
 c.save();
 try{
  if(h>w){c.fillStyle='#100e19';c.fillRect(0,0,w,h);c.translate(0,(h-w*.5625)/2);c.scale(w/960,w/960);c.beginPath();c.rect(0,0,960,540);c.clip()}
  chapters[index-1](c,g,f);
  g.texture(surface,[.21,.34,.12,.12,.12,.19,.086,.14,.30][index-1])
 }finally{c.restore()}
}
function pop(c,g,f){
 const {put,back,rect,poly,line,oval,label,star,dots,face,ball}=g;
 const cyan='#11cfe3',pink='#ff4e94',lemon='#ffdf18',paper='#fff9d3',edge='#15101c';
 const p=ease(f,0,17);
 const panels=[[lemon,pink,cyan],[pink,cyan,lemon],[cyan,lemon,pink],[lemon,cyan,paper]];
 // Four saturated screen pulls register one after the other.
 if(f<42){
  for(let j=0;j<4;j++){
   const [base,rim,eye]=panels[j],v=f-4*j,x=j%2*480,y=F(j/2)*270;
   c.save();c.beginPath();c.rect(x,y,480,270);c.clip();rect(x,y,480,270,base);
   dots(x,y,480,270,9,2.5,edge+'4f');
   put(x+211,y+172,1.85,-.18+.29*ease(v,10,22));
   star(0,-4,151,76,16,rim,.2,edge,3);
   face(0,3,1.33,.07,.62,1-.94*S(u(v,13,21)*PI),{eye,ear:base,cream:paper});
   back();
   const q=u(v,0,25);
   ball(x+485-199*S(q*PI*.84),y+168-137*A(C(q*PI)),63,q*6,edge);
   c.restore()
  }
  rect(475,0,10,540,edge);rect(0,265,960,10,edge)
 }else{
  const a=out(f,42,56),p=u(f,43,99);
  rect(0,0,960,540,pink);
  for(let j=0;j<21;j++){
   const u=j*T/21+.091*p;
   poly([436,268,436+C(u)*890,268+S(u)*890,436+C(u+.155)*890,268+S(u+.155)*890],cyan)
  }
  dots(0,0,960,540,9,1.8,edge+'66');
  put(488,274,.48+.52*a+.035*S(f*.41),-.13+.04*C(f*.18));
  star(0,0,432,208,16,paper,.21,edge,10);
  star(0,0,356,174,16,lemon,.095,edge,6);
  label('BOING!',19,21,191,edge,'Impact','center',edge,14);
  label('BOING!',0,0,191,'#fa372c','Impact','center',edge,15);
  label('BOING!',0,0,191,'#ff4735','Impact','center',paper,3);
  back();
  ball(65+p*840,482-466*A(S(p*PI)),56,f*.29);
  for(let j=0;j<6;j++)star(87+149*j,455+28*S(j*3+f*.15),j%2?27:14,5,4,paper,f*.074,edge,2)
 }
}
function glass(c,g,f){
 const {put,back,rect,poly,line,oval,star,dot,grad,glow,ball,run}=g;
 const r=rng(8411),p=f/149,lead='#100e22',gold='#ffe28f';
 const colors=['#087ea8','#438bcf','#11408c','#4f48b0','#04aac2','#6ddac6','#af518b','#f95b48','#feb938'];
 rect(-10,-10,980,570,lead);
 const zoom=1.38-.65*ease(f,0,80)+.28*ease(f,95,150);
 put(505-60*p,237+34*p,zoom,-.12+.225*p);
 function rose(x,y,k,m){
  put(x,y,k);
  dot(0,0,399,lead,gold,1.2);
  for(let i=0;i<24;i++){
   put(0,0,1,i*T/24);
   const pane=(a,b,cols)=>{
    const left=-.13,right=.13,pts=[];
    for(let j=0;j<=5;j++)pts.push(b*C(mix(left,right,j/5)),b*S(mix(left,right,j/5)));
    for(let j=5;j>=0;j--)pts.push(a*C(mix(left,right,j/5)),a*S(mix(left,right,j/5)));
    poly(pts,grad(a,0,b,0,...cols),lead,4)
   };
   pane(270,357,[colors[2],colors[4+i%2]]);
   pane(361,387,[colors[3],colors[1]]);
   for(let j=-1;j<2;j++){
    const y=j*31;
    poly([376,y-11,384,y,374,y+12,365,y],j===0?gold:'#51cde1',lead,2)
   }
   poly([235,0,[296,-26,319,-55,351,0],[319,55,296,26,235,0]],grad(238,0,351,0,colors[3],colors[i%2?7:5]),lead,4);
   line([278,-18,322,4,282,15],lead,1.8);
   dot(321,0,17,colors[i%2?8:6],lead,3);dot(321,0,7,gold);
   back()
  }
  dot(0,0,273,lead,'#e8c193',2);
  for(let j=0;j<12;j++){
   put(0,0,1,j*T/12);
   poly([24,0,251,-65,[277,-9,251,65]],colors[j%2?2:3],lead,4);
   poly([45,0,[123,-9,163,-93,253,0],[163,93,123,9,45,0]],grad(45,0,254,0,'#8236ad','#f85958','#ffd152'),lead,7);
   poly([103,0,159,-27,221,0,156,27],colors[j%2?1:4],lead,5);
   poly([137,0,162,-14,186,0,161,13],gold,lead,3);
   line([188,-32,220,-2,188,32],lead,2.5);
   put(0,0,1,PI/12);dot(231,0,24,colors[j%2?7:0],lead,5);
   star(231,0,16,6,6,gold,0,lead,2);
   back();back()
  }
  dot(0,0,95,lead,gold,2);
  for(let i=0;i<12;i++){
   put(0,0,1,i*T/12);oval(57,0,34,13,colors[i%3+5],lead,3);back()
  }
  dot(0,0,33,gold,lead,4);star(0,0,30,11,8,'#ef3e44',.33);
  if(!m)for(let i=0;i<900;i++){const a=r()*T,d=390*Q(r());line([d*C(a),d*S(a),d*C(a)+r()*9,d*S(a)+5],'#ffeebb55',.72)}
  back()
 }
 rose(-715,0,.82,true);rose(715,0,.82,true);rose(0,0,1,false);
 back();
 c.save();c.globalCompositeOperation='lighter';
 glow(377+153*p,197,328,308,'#ffc97c75');glow(315+345*p,60,237,238,'#fac0ba66');
 for(let j=0;j<17;j++){
  const x=117+r()*788;poly([x,-50,x+17,-50,x-119+55*p,560,x-178+55*p,560],'#fbcf8d0c')
 }
 for(let j=0;j<96;j++){
  const x=(r()*983+33*p)%968,y=(r()*623+64*p)%580;
  if(j%16)dot(x,y,r()*1.8,'#ffcd8e86');else star(x,y,6+3*S(f*.11+j),1.2,4,gold)
 }
 c.restore();
 const a=f/149,x=-36+a*886+174*ease(f,128,149),y=387-164*S(a*PI);
 const yb=y-45-36*S(PI*p);
 line([x+213,yb,[x+310,yb-56,x+354,yb+66,x+509,yb-42]],'#ed2c34',4);
 glow(x+213,yb,69,69,'#ff774aaa');ball(x+213,yb,30,f*.054,lead);
 run(x,y,1.12+.08*S(PI*p),f*.081,1,-.54+C(PI*a)*-.026+a*.99,{ink:'#090818',far:'#312045',cream:gold,eye:gold,rim:'#cc925c'});
 for(let i=-1;i<=15;i++){
  const xx=83*i-76*p;rect(xx,480,12,63,lead);oval(xx+47,530,27,37,null,lead,8);
  dot(xx+6,477,10,gold,lead,3)
 }
 rect(0,467,960,12,lead);rect(0,477,960,2,gold)
}
function forest(c,g,f){
 const {put,back,rect,poly,line,oval,dot,grad,glow,ball}=g;
 const r=rng(72358),p=f/149;
 rect(0,0,960,540,grad(0,0,0,540,'#c64729','#ffcb5c','#fcecaa'));
 glow(578,234,405,331,'#fff18bfa');dot(584,217,143,'#fff4be');
 function tree(x,y,k,clr,lean){
  put(x,y,k,lean);
  poly([-16,9,[-9,-37,-22,-209,11,-325],[6,-199,16,-96,18,1]],clr);
  for(let j=0;j<13;j++){
   const a=j%2?-1:1,b=-145-j*12.6,end=a*(50+r()*90);
   poly([0,b,[end*.56,b-24,end,b-99],[end*.67,b-14,0,b+15]],clr);
   for(let i=0;i<6;i++){
    const X=end*(.49+i*.11),Y=b-8-97*(.37+i*.139)**2;
    oval(X,Y,9+r()*9,25+r()*9,clr,null,0,a*(i%2?1.27:.14))
   }
  }
  back()
 }
 const cols=['#f8b440','#ed8033','#c95325','#8d321e','#4e201e','#28141a'];
 for(let j=0;j<4;j++){
  put(-p*(28+j*j*24),0);
  const col=cols[j];
  const y0=197+j*68,points=[-80,610];
  for(let k=0;k<=43;k++)points.push(k*33-61,y0+75*S(k*.23+j)+12*C(k*.78)+r()*11);
  points.push(1400,609);
  c.shadowColor='#58192377';c.shadowBlur=14;c.shadowOffsetY=-8;poly(points,col);c.shadowColor='transparent';
  for(let i=0;i<10;i++){
   const x=i*147-21,h=y0+72*S(x/141+j);
   if(x-p*(28+j*j*24)<331||x-p*(28+j*j*24)>739)tree(x,h+20,.46+r()*.32,col,r()*.44-.21)
  }
  back()
 }
 for(let i=0;i<94;i++){
  const x=(r()*1190-202*p+1130)%1070,y=(r()*580+p*117)%566;
  if(i%6)dot(x,y,r()*1.7,'#fff089c0');
  else oval(x,y,7,2.4,i%3?'#cc5226':'#fc923c',null,0,S(i+f*.064)*2)
 }
 const level=x=>branchY(x,f);
 const b=[];
 for(let i=-20;i<1000;i+=12)b.push(i,level(i));
 line(b,cols[4],49);line(b,'#64231b',18);
 for(let j=0;j<34;j++){
  const x=(j*48-493*p+1700)%1600;
  line([x,level(x),x-41,level(x)+56],cols[4],6);
  oval(x-30,level(x)+62,27,8,cols[4],null,0,1.3)
 }
 const bx=544+p*213+22*S(p*PI*4),yb=level(bx)-48-23*A(S(f*.076));
 line([bx,yb,[bx+63,yb-17,bx+136,yb+44,970,146]],'#bd131c',4);
 ball(bx,yb,29,p*21,cols[4]);
 drawGallop(g,gallopPose(6,f),{ink:'#28131b',far:'#5a2122',cream:'#ffc461',eye:'#ffeb8e',rim:'#ff8543'});
 for(const side of [-1,1]){
  put(side===-1?0:960,0,-side,0,1);
  for(let j=0;j<12;j++){
   const a=(j+.68)*.107;
   line([0,0,152*C(a),178*S(a)],cols[5],6);
   oval(191*C(a),200*S(a),70,17,cols[5],null,0,a+.47*S(f*.02+j))
  }
  for(let i=0;i<29;i++)oval(i*38-284*p,560+72*S(i*.41),43,104,cols[5],null,0,.29+.3*C(i));
  back()
 }
}
function rain(c,g,f){
 const {put,back,poly,line,rect,dot,grad,glow,label,ball,oval}=g;
 const p=f/149,r=rng(3252);
 rect(0,0,960,540,grad(0,0,105,412,'#242260','#8453ae','#ff6895','#ffc994'));
 const x0=390-142*p;
 // Long-lens skyline, aerials and painted power lines behind the track.
 for(let j=0;j<2;j++){
  const v=75+j*202;
  for(let i=0;i<28;i++){
   const x=i*56-v*p,y=r()*176+62+j*75,w=39+r()*46;
   rect(x,y,w,360,j?'#232450':'#493374');
   rect(x+2,y+3,w*.47,317,j?'#283368':'#5a4595');
   rect(x+4,y-11,r()*28,11,'#252451');line([x+16,y,x+16,y-43],'#2b2052',1);
   if(i%3===1){dot(x+16,y-43,2,'#ffadae');glow(x+16,y-43,11,11,'#ff377fa2')}
   for(let k=0;k<6;k++)for(let l=0;l<14;l++){
    const n=r(),Y=y+10+l*14;
    if(n>.26&&Y<390)rect(x+4+k*w*.142,Y,w*.103,5,n>.89?'#f78aab':n>.635?'#7bb5e7':'#484788')
   }
  }
 }
 for(let j=0;j<4;j++){
  const x=j*534-542*p;
  line([x,1,x+45,395],'#181735',15);
  line([x-53,72,x+89,56],'#202046',7);
  for(let i=0;i<6;i++){
   const y=20+i*13;
   line([x-444,y-17,[x-218,y+98+i*7,x+6,y+8],[x+274,y+110,x+536,y+3]],'#201733',1.2+(i%3)*.83)
  }
  for(let i=0;i<3;i++)rect(x+5+i*12,53,7,12,'#151430')
 }
 const colors=['#ff3664','#22d6ef','#ff944b','#38c4ed'];
 function sign(x,y,col,word){
  rect(x-7,y-20,82,344,'#151230');rect(x-2,y-7,74,330,col);
  rect(x+2,y-3,66,330,'#171136');
  glow(x+37,y+104,123,304,col+'68');
  for(let i=0;i<word.length;i++)label(word[i],x+34,y+25+48*i,42,'#fffece','Impact','center',col,4);
  rect(x+12,y+218,44,3,col);rect(x+12,y+229,44,3,col)
 }
 for(let i=0;i<8;i++){
  const x=279*i-p*876-140;
  sign(x,65+54*S(i*2.4),colors[i%4],['JAZZ','HOTEL','24H','RAMEN'][i%4]);
 }
 for(let j=0;j<5;j++){
  const x=j*425-881*p;
  line([x,305,x,408],'#121731',15);line([x,304,x+421,305],'#121731',7);line([x,301,x+419,301],'#fea9cb',1.5);
  for(let i=0;i<11;i++)rect(x+i*38,305,5,111,'#202042')
 }
 // Wet pavement. Break reflected coloured signs at every ripple.
 rect(0,396,960,144,grad(0,395,20,540,'#100c27','#3d2a63','#120d25'));
 for(let i=0;i<8;i++){
  const x=279*i-p*876-104,col=colors[i%4];
  glow(x,448,138,124,col+'ae');
  for(let j=0;j<79;j++){
   const y=399+r()*151,len=r()*63;
   rect(x+(r()-.5)*71-len/2+14*S(y*.54+f*.31),y,len,r()*3.4,col+'94')
  }
 }
 for(let j=0;j<48;j++){
  const x=r()*994,y=405+r()*130,phase=(p*11+r())%1;
  oval(x,y,26*phase,3*phase,null,'#68a1d494',1)
 }
 const pose=gallopPose(7,f),X=pose.x,bx=646+p*137,by=386-56*A(S(f*.093));
 line([bx,by,[bx+76,380,bx+128,400,1010,311]],'#ee3e73',4);
 glow(bx,by,95,77,'#ff334484');
 ball(bx,by,37,f*.28,'#410e3d');
 const fur={ink:'#0c0e23',far:'#3b3966',rim:'#6ccae4',edge:'#513374',eye:'#e8f887',ear:'#ff6d82',cream:bone};
 c.save();c.globalAlpha=.42;put(0,419*1.74,1,0,-.74);drawGallop(g,pose,fur);back();c.restore();
 line([X-168,417,[X-83,408,X+166,419]],'#151429a0',16);
 drawGallop(g,pose,fur);
 for(let j=0;j<114;j++){
  const foot=pose.feet[j%4],q=foot.age/(.25+.19*r());
  const x=foot.plantX-q*(12+r()*98),y=419-r()*58*4*q*(1-q);
  const dx=r()*7,width=1+r()*1.6;
  if(q<1)line([x,y,x-dx,y+3],j%3?'#8ae1ffb0':'#fff5ffb0',width)
 }
 for(let j=0;j<475;j++){
  const depth=r(),x=(r()*1200+5400-f*(10+depth*21))%1200-85,y=(r()*650+f*(9+depth*13))%650-54;
  const l=8+24*depth;
  line([x,y,x-l*1.27,y+l],j%2?'#fde4fc6b':'#42c5f990',.44+depth*.68)
 }
 for(let j=0;j<3;j++){
  const x=j*1510+1358-21*f;
  rect(x,-6,34,560,'#110e23');rect(x,0,5,540,'#9160a0')
 }
}
function deco(c,g,f){
 const {put,back,rect,dot,line,grad,poly,star,glow,run,ball,label}=g;
 const b='#080e17',gold='#f7c869',pale='#ffe9aa',p=f/149,solid=grad(0,0,586,420,'#fff3bc','#99602e','#f5ce83','#8c582b');
 rect(0,0,960,540,b);
 for(let i=0;i<2;i++){
  put(i?960:0,0,i?-1:1,0,1);
  for(let j=0;j<14;j++){
   const x=j*23,y=100+S(j*.36)*83;
   rect(x,y,22,540,grad(x,y,x+22,y,'#080a13','#674221','#131a27'));
   line([x,y+19,x+10,y,x+22,y+19,x+22,y+264],gold,1.5)
  }
  for(let j=0;j<15;j++)line([0,j*21+36,150,177+j*21,340,j*21+35],j%4?pale:gold,j%4?1:4);
  for(let j=0;j<8;j++)poly([0,540,j*34,540,j*34,480-j*12,0,179+j*28],b,gold,2);
  back()
 }
 const zoom=1.1+.52*ease(f,67,133);
 put(480,279,zoom);
 // Concentric brass, enamel, and the clock escapement.
 for(let j=0;j<5;j++)dot(0,0,268-7*j,j%2?b:solid,gold,1);
 for(let i=0;i<120;i++){
  put(0,0,1,T*i/120);
  line([i%10?218:204,0,229,0],gold,i%10?.87:3.5);
  if(i%10===0)poly([192,0,206,5,218,0,206,-5],pale);
  back()
 }
 dot(0,0,187,'#0b1722',gold,1);
 for(let i=0;i<12;i++){
  const a=T*i/12-PI*.5;
  label(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i],166*C(a),166*S(a),24,pale,'Georgia')
 }
 for(let i=0;i<48;i++){
  const a=i*T/48;
  poly([0,0,137*C(a),137*S(a),137*C(a+.065),137*S(a+.065)],i%2?'#975623':'#d49b53');
 }
 dot(0,0,131,b,gold,3);
 for(let j=0;j<3;j++){
  put(62*C(j*T/3),62*S(j*T/3),1,f*.010*(j===1?-2:1));
  for(let n=0;n<22;n++){put(0,0,1,n*T/22);rect(39,-3,12,6,solid);back()}
  dot(0,0,42,solid);dot(0,0,34,b);dot(0,0,17,solid);
  for(let k=0;k<6;k++){put(0,0,1,k*T/6);line([0,0,36,0],gold,4);back()}
  dot(0,0,6,b,gold);back()
 }
 const angle=-PI/2-.6+.6*ease(f,70,119);
 for(const a of [angle,-2.3+.65*ease(f,0,119)]){
  put(0,0,1,a);poly([-39,-6,143,-3,161,-9,192,0,161,9,143,3,-39,6],solid,b,1.8);back()
 }
 put(0,0,1,-PI*.5+T*ease(f,0,121));line([-48,0,231,0],scarlet,2.4);dot(197,0,5,scarlet);back();
 dot(0,0,17,solid,b,2);dot(0,0,6,b);
 back();
 glow(493,162,370,204,'#f3ae4440');
 const a=ease(f,0,119),fall=u(f,122,149)**2,bx=355+395*a,by=351-158*S(PI*a)-156*a+495*fall;
 const x=45+487*a,y=444-161*S(a*PI)-171*a+440*fall;
 const style={ink:'#070810',far:'#5d3e29',eye:pale,cream:gold,ear:'#c19060',rim:pale,edge:gold};
 // A held beat before gravity resumes.
 ball(bx,by,36,f*.13,b);
 const flip=ease(f,27,87),coil=S(PI*flip);
 run(x,y,1.23+.19*a-.31*coil,N(118,f)*.17,.98-.96*coil,-.49+.29*a+.83*fall+T*flip,style);
 for(let j=0;j<26;j++){
  const a=j*2.4+.13*p,z=9*S(j*3.9+p*3)**4;
  star(480+438*C(a),274+262*S(a),z,z*.21,4,gold)
 }
}
function book(c,g,f){
 const {put,back,rect,poly,line,oval,dot,face,sit,ball,star}=g,r=rng(703),p=f/149;
 const reveal=ease(f,19,61),reach=ease(f,73,107),x=406-133*reveal+73*reach,y=417-56*(1-ease(f,0,12))-10*S(reach*PI);
 rect(0,0,960,540,'#fdf2ce');
 // Wax strokes are anchored to the page. Slow changes of pressure are
 // exposed on threes to make the coloured shapes breathe.
 const jitter=rng(140+F(f/3));
 function sketch(X,Y,w,h,color){
  for(let j=0;j<135;j++){
   const a=r()*T,d=.97+r()*.055;
   line([X+w*d*C(a),Y+h*d*S(a),X+w*C(a+.31),Y+h*S(a+.31)],color,jitter()*2.2+.44)
  }
 }
 function scribble(X,Y,w,h,col){
  put(X,Y,1,-.12);
  for(let i=-w;i<w;i+=2){
   const j=h*Q(1-(i/w)**2);
   line([i-1,-j+jitter()*6,i+3,j-jitter()*6],col,1.2+r()*3)
  }
  back()
 }
 for(let i=0;i<12;i++){
  const x=(i*159+33)%960,y=79+S(i*13)*34;
  line([x,y,[x+15,y-9,x+25,y+2],[x+34,y-22,x+53,y-17],[x+64,y-30,x+90,y-7]],'#7ab4c876',4)
 }
 for(let i=0;i<19;i++){
  const x=26+i*53,y=228+C(i*1.22)*28;
  const col=i%2?'#e4bf75':'#e5936d';
  star(x,y,6+r()*13,3,5,col,i*.3)
 }
 put(470,374,1.36-.36*reveal);c.translate(-470,-374);
 oval(480,419,377,71,'#77bcb9');
 sketch(480,419,379,72,'#31868b');sketch(480,419,345,55,'#f5db9d');
 for(let i=0;i<118;i++){
  const X=143+r()*650;
  line([X,456+r()*9,X+13,445-r()*7],'#d5ebbc87',2)
 }
 const tuck=ease(f,82,110),bx=547+97*reveal-115*tuck,by=411-41*A(S(PI*u(f,0,31)*2))*(1-u(f,0,31));
 const dark='#202339',blink=1-.968*S(PI*u(f,102,129));
 sit(x,y,1.32,tick(f),.77,blink,{ink:dark,eye:'#eddd60',rim:'#706389'},9*tuck);
 // The small kitten comes into view pulling the same strand with its paw.
 const kx=1080-reveal*329-tuck*120,ky=429;
 put(kx,ky,-.84,-.08, .84);
 sit(0,0,.93,1+p*4,.76,1-.95*S(PI*u(f,113,139)),{ink:'#bb522f',far:'#892c19',cream:'#fff6cc',eye:'#f8efaf',rim:'#ffb042'},0);
 for(let i=-1;i<=1;i++)line([9+i*12,-157,9+i*10,-149+5*(i===0)],'#7d3328',4);
 back();
 line([bx,by,[bx+50,by+42,kx-71,357,kx-59,399],[kx-47,445,kx+5,429,kx+9,407]],'#e83024',4.5);
 ball(bx,by,36,p*8,ink);
 if(reach>0){
  const X=x+39+reach*103,Y=y-20-22*reach-32*S(PI*reach);
  line([x+30,y-61,[x+53,y-6,X,Y]],dark,27);
  oval(X,Y,22,14,bone,dark,2)
 }
 line([kx-13,391,kx-57,397],'#bb522f',23);oval(kx-65,398,15,11,bone,'#893825',1.4);
 if(f>81){
  put(507,188,1.1*out(f,82,105)+.08*S(p*25),-.11);
  const heart=[0,43,[-91,-9,-32,-69,0,-30],[38,-70,91,-6,0,43]];
  poly(heart,'#e64839','#c4292e',2.6);c.save();poly(heart);c.clip();scribble(0,0,56,54,'#fa65428c');c.restore();back()
 }
 back();
 function tick(f){return 1+.048*f}
}
const chapters=[room,rooftops,manga,pop,glass,forest,rain,deco,book];
