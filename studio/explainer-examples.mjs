// Original code-only examples. The same functions are exposed to the Creative Animator.
// Primitive dimensions are full extents. Labels use normalized screen coordinates.
export const explainers=[
 {id:'engineering',title:'Why the small gear turns twice',chapter:'Gear ratios',seconds:8,
 line:'Twenty-four teeth drive twelve. One complete turn of the large gear makes the small one turn twice.',code:`
world('gallery-daylight');
const vertical=W<H;
// Align the drive with "turn" when the voice service provides a word clock.
const drive=Math.min(.68,Math.max(.26,wordTime(6,.43*duration)/duration));
const reveal=t*.43/drive;
const split=fx.smootherstep(.03,.23,reveal)-fx.smootherstep(.27,.46,reveal);
const turn=fx.smootherstep(drive,.98,t)*2*PI;
const yaw=mix(.29,-.25,t)+.46*split;
const range=vertical?10:6.55;
camera(range*sin(yaw),1.41+.4*split,range*cos(yaw),0,.12,0,vertical?44:38);
label(t<drive-.03?'24 TEETH   /   12 TEETH':'1 TURN   /   2 TURNS',.5,.14,22,'#fff9e9','#142d3b');
subject(.58,0,0,.15);
finish('stone');
shape('round',0,0,-.81,4.32,2.98,.28,'#b8c8cd');
for(let i=0;i<2;i++){
 const x=i?1.2:-.6,r=i?.6:1.2,z=i?split*.78:0;
 finish('steel');
 shape('cylinder',x,0,-.4,2*r+.11,.12,2*r+.11,'#465a69',PI/2);
 shape('cylinder',x,0,-.24+z*.5,.204,.8+z,.204,'#dfe9ed',PI/2);
 const a=i?PI/12-2*turn:turn;
 gear(x,0,z,r,i?12:24,a,i?'#075269':'#df4a25');
 finish('paper');
 shape('round',x-r*.68*sin(a),r*.68*cos(a),z+.167,.074,.21*r,.05,'#fff0bd',0,0,a);
}
for(let dx of [-1,1])for(let dy of [-1,1]){
 finish('steel');
 shape('cylinder',dx*1.866,dy*1.204,-.63,.135,.085,.135,'#33465c',PI/2);
 shape('box',dx*1.866,dy*1.204,-.585,.08,.021,.012,'#aebdc9',0,0,.7);
}
`},
 {id:'atlas',title:'The narrow passage',chapter:'Maritime routes',seconds:8,
 line:'Even a wide shipping route can depend on a single narrow passage. This map shows how that bottleneck works.',code:`
world('stratosphere-noon');
const v=W<H,angle=t*1.04-.59,p=fx.smootherstep(.01,1,t),z=2.76-5.52*p;
const path=q=>.67*sin(q*.78);
const follow=beat(.1,.47)-beat(.56,.97),dist=(v?8.45:7.8)-3*follow;
const dx=path(z)*.79,dz=z*.63;
camera(dx+sin(angle)*dist*.68,dist*.95,dz+cos(angle)*dist*.68,dx,0,dz,v?49:43);
label(t<.32?'SHIPPING LANE':t<.67?'THE BOTTLENECK':'OPEN WATER',.5,.14,23,'#112f43','#ffdf94');
label('SCHEMATIC',.5,.715,15,'#f7efda','#123340');
subject(path(z),.16,z,.093);
finish('enamel');
shape('box',0,-.159,0,26,.3,28,'#09647e');
function edge(q){return .53+1.42*beat(.13,3.5,Math.abs(q))+.043*sin(7*q)}
for(let d of [-1,1]){
 for(let k=0;k<4;k++){
  let triangles=[];
  const y=.025+k*.085;
  function point(q,level){
   return [path(q)+d*(edge(q)+k*.17+.065*sin(7*q+k*.8)),level,q];
  }
  for(let i=0;i<42;i++){
   const a=-10.5+i*.5,b=a+.5;
   const A=point(a,y),B=point(b,y),C=[d*14,y,a],D=[d*14,y,b];
   triangles.push(...A,...B,...D,...A,...D,...C,...A,...point(a,y-.095),...B,...B,...point(a,y-.095),...point(b,y-.095));
  }
  finish('paper');mesh(triangles,['#f2dfad','#d6bd83','#aeb072','#748b59'][k]);
 }
 for(let j=0;j<30;j++){
  const q=rand(3*j)*11-5.5,x=path(q)+d*(edge(q)+.87+rand(5*j)*2.1);
  shape('cone',x,.476,q,.339,.51+rand(j)*.36,.326,'#506f53');
 }
}
for(let i=0;i<52;i++){
 const q=-6+i*.23;
 if(i%2===0||q>z)beam([path(q),.025,q],[path(q+.216),.025,q+.216],.041,q>z?'#ffd165':'#7be1e6');
}
vessel(path(z),.015,z,Math.atan(.523*cos(z*.78)),.537);
for(let i=0;i<2;i++)vessel(path(z-2.76-i*2.7),.01,z-2.76-i*2.7,.06,.34);
`},
 {id:'science',title:'One beam, many colors',chapter:'Dispersion',seconds:8,
 line:'White light contains many wavelengths. Inside a prism they bend by different amounts and emerge as a spectrum.',code:`
world('noir-maquette');
const v=W<H,a=.22*cos(t*PI),dist=v?17.94:9.46;
camera(sin(a)*dist,.9+1.16*sin(t*PI),cos(a)*dist,0,-.08,0,v?48:41);
label(t<.35?'WHITE LIGHT':'VISIBLE SPECTRUM',.5,.14,23,'#101727','#d7f6ff');
subject(0,0,0,.39);
const A=[0,1.42],B=[-1.22,-.76],C=[1.22,-.76];
for(const z of [-.68,.68]){
 finish('glass');mesh([...A,z,...B,z,...C,z],'#80dbff');
 for(const [p,q] of [[A,B],[B,C],[C,A]]){
  finish('enamel');
  segment([...p,z],[...q,z],.026,'#aed3ee','cylinder',.32);
  segment([...p,-.68],[...p,.68],.023,'#77baca');
  if(z<0){finish('glass');mesh([...p,z,...q,z,...q,-z,...p,z,...q,-z,...p,-z],'#acf0ff')}
 }
}
const colors=['#fc3734','#ff7924','#ffd83c','#38da73','#21caff','#3366ff','#ab5cfc'];
finish('matte');
beam([-4.52,.8,0],[-.615,.32,0],.087,'#fcfeff',beat(.01,.238));
for(let i=0;i<7;i++){
 const end=[.733+i*.018,.113-i*.032,0];
 beam([-.615,.32,0],end,.037,colors[i],beat(.238,.449));
 const target=[4.37,-.06-i*.338,0];
 beam(end,target,.084,colors[i],beat(.449,.76));
 if(t>.76){
  const p=(t-.76)*4;
  shape('sphere',mix(end[0],target[0],p),mix(end[1],target[1],p),0,.115,.115,.115,colors[i],0,0,0,1.16);
 }
}
light(.79,.116,.35,'#6fdbfc',.06+beat(.245,.4)*.65);
for(let i=0;i<78;i++){
 const q=rand(i+55);
 shape('sphere',rand(i)*12-6,rand(i*21)*8-4,-2-q*3,.027,.027,.027,'#9bbbd4',0,0,0,.26);
}
`},
 {id:'finance',title:'Growth on growth',chapter:'Compounding',seconds:8,
 line:'In this example, a thousand dollars earns ten percent each year. After five years, the balance is about sixteen hundred and eleven dollars.',code:`
world('sunlit-concrete');
const v=W<H,years=5*beat(.06,.923);
const whole=Math.floor(years),pct=fx.smootherstep(.18,.86,years-whole);
const total=1000*1.1**whole*(1+.1*pct),year=Math.round(whole+pct);
const r=v?11.92:8.17;
camera(1.48-2.96*t,4.13,r,0,1.17,0,v?39:34);
label('YEAR '+year+'    /    $'+Math.round(1000*1.1**year),.5,.141,23,'#152636','#fff5ce');
subject(1.07,1.16,0,.12);
finish('stone');shape('box',0,-.22,0,34,.14,34,'#d6d5c7');
for(const d of [-1,1]){
 finish('enamel');shape('round',d*1.07,-.075,0,1.82,.15,1.93,'#154951');
 coinStack(d*1.07,0,d<0?1000:total,d<0?'#98aec3':'#e9ad45');
}
label('START',v?.28:.345,v?.675:.724,18,'#faffff','#304659');
label('10% EXAMPLE',v?.71:.665,v?.675:.724,18,'#fffffa','#185a51');
`},
 {id:'product',title:'A lens in layers',chapter:'Product launch',seconds:8,
 line:'Inside this compact camera, a stack of precisely spaced elements focuses light on the sensor.',code:`
world('noir-maquette');
const v=W<H,p=beat(.148,.477)-beat(.67,.904),yaw=.496+1.02*p+.31*sin(t*PI*2);
const radius=(v?10.85:6.85)+p*.72;
camera(radius*sin(yaw),1.27+1.18*sin(t*PI),radius*cos(yaw),0,.054,p*.77,v?46:39);
label(t<.25?'FRAME   /   01':t<.76?'OPTICAL ASSEMBLY':'IN FOCUS',.5,.14,21,'#e9f8ff','#1e3844');
subject(0,0,.91,.31);
finish('enamel');
shape('round',0,0,-.38,3.43,2.054,.874,'#15202e');
finish('steel');shape('round',0,.888,-.36,3.43,.33,.89,'#acb8be');
shape('round',0,-.937,-.36,3.41,.19,.88,'#8994a4');
shape('cylinder',-1.108,1.107,-.356,.454,.123,.454,'#d45a29');
shape('cylinder',.938,1.125,-.356,.59,.178,.59,'#222c38');
finish('matte');shape('round',-.832,.883,.09,.81,.217,.051,'#18202a');
for(let i=0;i<10;i++)shape('box',1.131+i*.043,-.11,.089,.018,1.315,.03,'#36454c');
for(let j=0;j<6;j++){
 const z=.21+j*.126+p*j*.392,r=.818-j*.042;
 finish('steel');ring(0,0,z,r,.099,j===4?'#df6625':'#6d8695');
 shape('cylinder',0,0,z-.015,r*1.811,.094,r*1.811,'#14222b',PI/2);
 finish('glass');shape('sphere',0,0,z+.023,r*1.61,r*1.61,.143,'#3a93e8');
 if(j===5){
  finish('enamel');
  for(let i=0;i<34;i++){
   const a=2*PI*i/34+t;
   shape('box',r*.962*cos(a),r*.962*sin(a),z+.057,.038,.018,.014,'#cfedf6',0,0,a);
  }
  shape('sphere',-.144,.139,z+.107,.117,.062,.021,'#86b7ff',0,0,.35,.56);
 }
}
light(-2.7,2.149,2.014,'#63cafa',11);light(2,.59,4,'#ff8542',6.3);
finish('stone');shape('box',0,-1.15,0,38,.22,38,'#121b29');
`}
];
