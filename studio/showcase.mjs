// Editable shot bodies for the isolated Creative Animator. All dimensions in metres.
export const examples=[
 {id:'duel',title:'Crossing blades',chapter:'Action choreography',seconds:10,
 line:'Two guards. Three clashes. One last counter.',code:`
const portrait=W<H, contact=[.26,.5,.792];
const speed=keys([[0,0],[.14,.06],[.25,.95],[.278,.96],[.36,.21],[.429,.1],[.5,1],[.56,.84],[.66,.15],[.716,.19],[.79,1],[.824,.97],[.944,.24],[1,.09]]);
const moving=t<.34?0:t<.63?1:2;
const x=sin(t*PI*4)*.41;
const y=keys([[0,1.91],[.17,2.12],[.26,1.32],[.36,1.9],[.5,.954],[.63,1.47],[.71,2.03],[.792,1.61],[1,1.16]]);
const strike=contact[moving],dt=(t-strike)*duration;
const spark=dt>=0?Math.exp(-dt*11):0;
const side=moving===1?-1:1;
const orbit=sin(t*PI*2)*1.16;
const dist=portrait?6.87:moving===1?3.76:4.53;
camera(orbit,1.31+.32*sin(t*PI*4)+spark*.09,dist-.51*speed,0,1.12,0,portrait?54:39);
sky('#202842','#763947',1.14);
light(-4,7,-3,'#ff9968',3,'sun');
light(0,2.3,2,'#8bccff',9);
light(x,y,.44,'#ffd58e',.1+spark*18);
shape('box',0,-.18,-1,17,.353,6,'#2d3846');
shape('sphere',-1.92,3.41,-9,6.13,6.13,1,'#ffb778',0,0,0,1.23);
for(let j=-20;j<=20;j++){
 shape('box',j*.442,-.001,-.6,.427,.01,5.21,j%2?'#434354':'#3c4253');
 const h=1.42+rand(j)*2.1;
 shape('cone',j*.71,h/2,-4.3-rand(j)*2.3,.959,h,1.2,'#14182d');
 if(j%3===0){
  shape('box',j*.442,.52,-2,.111,1.1,.111,'#371e2b');
  shape('sphere',j*.442,1.17,-2,.125,.22,.125,'#ff954c',0,0,0,2);
 }
}
for(const h of [.516,.85])shape('box',0,h,-2,20,.054,.065,'#642d34');
for(const d of [-1,1]){
 const lead=d===side;
 const gap=1-beat(.68,.97,speed);
 const endX=x*.42+d*gap*(lead?.9:1.24);
 const endY=y+gap*(lead?.32:-.46);
 fencer(d*1.14,-d,speed*(lead?1:.82),.1+.13*speed+(lead?0:.048),[endX,endY,.055],d===1?'#29bfdd':'#ff3827',d===1?'#102840':'#762638');
}
for(let j=0;j<77;j++){
 const py=3.6*((rand(j)-seconds*(1+.2*rand(j+4)))%1+1)%3.6;
 shape('box',rand(j+261)*8-4+py*.24,py,rand(j+81)*4-2.4,.005,.086,.005,'#92b3d4',0,0,-.24,.23);
}
if(dt>=0&&dt<.43)for(let j=0;j<29;j++){
 const theta=j*2.4,vel=1+rand(j)*4;
 shape('box',x*.42+dt*vel*cos(theta),y+dt*vel*sin(theta)-4.9*dt*dt,.08+dt*rand(j),.082,.012,.012,j%2?'#ff9955':'#fff6ae',0,0,theta,2);
}
`},
 {id:'race',title:'Slipstream',chapter:'Motorsport',seconds:10,
 line:'The orange car breaks out of the slipstream and takes the lead.',code:`
const travel=seconds*14+.5*seconds*seconds;
const pass=beat(.16,.846),lane=beat(.11,.365)-beat(.765,.98),rival=-6.9+15.4*pass;
const px=-1.41+3.23*lane,portrait=W<H;
const cam=t<.26?0:t<.68?1:2;
const bob=.012*sin(travel*1.82);
if(cam===0)camera(px+2.66,1.041+bob,portrait?8.35:5.73,px,.59,-.55,39);
if(cam===1)camera(portrait?10:6.07,2.09+1.67*pass,3.1-6*pass,.2,.5,0,portrait?55:49);
if(cam===2)camera(px+1.24+2*beat(.7,1),.683+bob,portrait?-9:-6,px,.51,0,43);
sky('#b3c8d7','#e8bfa7',1.16);light(-8,9,-6,'#ffe4ad',2.43,'sun');
shape('box',0,-.184,0,136,.32,280,'#556a48');
shape('box',0,-.052,0,11,.097,280,'#323b44');
for(const d of [-1,1]){
 shape('box',d*4.935,0,0,.142,.007,259,'#f3eed8');
 shape('box',d*6.35,.432,0,.19,.95,256,'#788489');
}
for(let j=-18;j<=18;j++){
 const z=6*j+(travel%12);
 shape('box',0,.003,z,.118,.006,2.54,'#e5dfcc');
 for(const d of [-1,1]){
  shape('box',5.31*d,.011,z,.52,.02,5.97,j%2?'#b12021':'#ffebd1');
  if(!(cam===1&&d>0))shape('cylinder',6.32*d,1,z,.13,2.1,.13,'#1c2c3f');
  const h=5+rand(31+j-(Math.floor(travel/12)*2))*6;
  shape('cone',(10+rand(72+j-(Math.floor(travel/12)*2))*6)*d,h*.5,z,5,h,5,'#253f37');
 }
}
begin(-1.41,bob*.35,rival);coupe(travel-rival,'#bcc9d4',0,0);end();
begin(px,bob,0,-.011, .026*(beat(.73,.81)-beat(.89,1)-beat(.12,.23)+beat(.31,.42)),.02*sin(lane*PI));
coupe(travel,'#f25413',.076*sin(lane*PI)*(t<.5?-1:1),0);end();
`},
 {id:'ocean',title:'Below the blue',chapter:'Marine documentary',seconds:15,
 line:'A mother and calf surface together, then dive below the light.',code:`
const phase=seconds*2.33,portrait=W<H;
const dive=beat(.44,.92),breathe=sin(seconds*.635)*.215;
const dist=portrait?16.9:7.35;
const opening=beat(.037,.34);
camera(-3.14+opening*3.64,1.067-dive*.84,mix(2.79,dist,opening),mix(-1.71,-.052,opening),.322-.24*dive,0,43);
sky('#085574','#123854',1.262);
light(-5,9,3,'#97e3ff',2.8,'sun');light(0,4,0,'#37d9ef',14);
begin(.19*sin(phase*.34),.64+breathe-.62*dive,0,0,.104*sin(t*4),.093*cos(t*6)+.166*dive);
whale(phase,'#315675','#abc6c6');end();
begin(.96-t*.755,-.716-.215*dive+.19*sin(.95*seconds),.82,0,.138,.164*dive,.428);
whale(phase*1.23,'#457793','#c1d8d2');end();
for(let i=0;i<32;i++){
 const x=(i-16)*1.41+seconds*.599;
 const y=5.14+.33*sin(x+seconds*.48);
 shape('box',x,y,-2,1.42,.035,22,i%3?'#137f97':'#2398ae',0,0,.106*sin(x),.74);
 const z=-7-rand(i)*3,h=3+rand(i+5)*4;
 shape('sphere',x,-6.75,z,5,h,4,'#0a364c');
}
for(let i=0;i<78;i++){
 const x=(rand(i)*18+seconds*.57)%18-9,y=(rand(i+80)*9+seconds*.28)%9-4.5;
 const s=.006+.017*rand(i*32);
 shape('sphere',x,y,rand(i+44)*7-4.25,s,s,s,'#9bd4db',0,0,0,.48);
}
`}
];
