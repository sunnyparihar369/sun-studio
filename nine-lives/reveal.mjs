// The chase resolves into Sunny's actual Nine Lives composition and timeline.
import {loadImage,createCanvas} from '@napi-rs/canvas';
import fs from 'node:fs';
import {path,render} from './build.mjs';
import {drawing} from '../src/cinema/nine.mjs';
const {box,count,n}=JSON.parse(fs.readFileSync(path+'/view.json'));
if(n!==9)throw Error('Wrong episode loaded');
const screen=await loadImage(path+'/desk.png'),ratio=screen.width/1630;
const logo=await loadImage(Buffer.from(fs.readFileSync('studio/sunny.svg','utf8').replace('<svg ','<svg width="512" height="512" ')));
const dark='#14131c',ivory='#fff1ce',red='#f23126',blue='#2528b5',mint='#b0e1d8';
const {sin:S,cos:C,PI}=Math;
const u=(f,a,b)=>Math.min(1,Math.max(0,(f-a)/(b-a)));
const e=(f,a,b)=>{const v=u(f,a,b);return v*v*v*(10+v*(-15+v*6))};
const lift=(f,a,b)=>1-(1-u(f,a,b))**4;
const mix=(x,y,v)=>x+(y-x)*v;
function draw(c,f){
 c.save();c.setTransform(2,0,0,2,0,0);c.lineCap=c.lineJoin='round';
 const g=drawing(c),{put,back,rect,face,label,line,ball,star,texture,dots,run}=g;
 const type=(s,x,y,w,size,color,font='Impact')=>{
  c.font=size+'px "'+font+'",sans-serif';
  const scale=w/c.measureText(s).width;
  put(x,y,scale,0,1);label(s,0,0,size,color,font,'left');back()
 };
 const word=(text,x,y,w,size,col,v)=>{
  put(0,0);c.beginPath();c.rect(0,y-size*.58,960,size*1.19);c.clip();
  type(text,x,y+(1-v)*size*1.08,w,size,col);back()
 };
 if(f<100){
  const p=e(f,0,37),scale=mix(960/box.width,.484,p);
  rect(0,0,960,540,ivory);
  dots(2,2,960,540,9,.44,'#9f674937');
  const ang=f*.055;
  line([-40,105,[11,171,35,31,81,104],[128,170,107,67,170,110]],red,4);
  ball(174,110,36,ang, dark);
  word('NINE LIVES.',43,224,357,91,dark,lift(f,23,42));
  word('ONE STUDIO.',43,317,383,91,red,lift(f,28,48));
  const a=lift(f,32,54);
  put(43+54*(1-a),428);c.globalAlpha=a;
  c.drawImage(logo,0,-25,48,48);type('Sunny Studio',54,0,183,27,dark,'Franklin Gothic Heavy');back();
  const X=mix((293-box.x)*960/box.width,465,p),Y=mix((66-box.y)*960/box.width,52,p);
  const W=966*scale,H=896*scale;
  c.save();c.shadowColor='#4319165a';c.shadowBlur=44*p;c.shadowOffsetY=13*p;
  c.beginPath();c.roundRect(X,Y,W,H,17*p);c.fillStyle=dark;c.fill();
  c.shadowColor='transparent';c.clip();
  c.drawImage(screen,293*ratio,66*ratio,966*ratio,896*ratio,X,Y,W,H);
  c.restore();
  const wipe=e(f,90,100);rect(0,540*(1-wipe),960,544,blue)
 }else if(f<188){
  const p=f-100;
  rect(0,0,960,540,blue);
  // Each moving relief is redrawn here in new poses, independent of the film.
  const palette=['#fa674c',mint,'#f8be22','#fc8fb7','#fce7b3','#21bdcb','#94acec','#d99ad3','#ff5835'];
  for(let j=0;j<9;j++){
   const i=j%3,row=Math.floor(j/3),z=151;
   const q=lift(p,i*2+row*2,19+i*2+row*2);
   const x=467+i*156,y=38+row*156+540*(1-q);
   const blink=1-.96*S(PI*u(p,23+j*3,29+j*3)),look=S(.093*p+j*.85);
   put(x,y);c.beginPath();c.rect(0,0,z,z);c.clip();
   rect(0,0,z,z,palette[j]);
   if(j%3===0)dots(0,0,156,156,6,1.2,'#1113294c');
   if(j%3===2)star(78,75,109,59,13,ivory,p*.018);
   if(j%3===1)for(let k=0;k<11;k++)line([-9,30*k,198,k*30-178],'#ffffff51',6);
   face(77+9*look,103+6*C(p*.126+j),1.01+(j%3)*.15,-.17*look,look,blink,{eye:j%2?'#e7f258':ivory,ear:palette[(j+5)%9],ink:j===3||j===8?'#992126':dark});
   back()
  }
  word(String(count),43,206,363,265,ivory,lift(p,0,19));
  word('STYLES',50,380,351,110,'#edfb5d',lift(p,8,28));
  const a=e(f,176,188);
  rect(960*(1-a),0,970,540,ivory)
 }else{
  const t=f-188,a=lift(t,0,23),q=e(t,0,44);
  rect(0,0,960,540,ivory);
  // The kitten checks the audience and ducks back behind the name.
  const X=731+19*S(t*.051);
  put(X,168+141*(1-lift(t,7,32)),.96,.12*C(t*.082));
  face(0,0,1,0,-.65*C(t*.08),1-.954*S(PI*u(t,63,76)),{ink:'#b44a29',eye:'#fdf0be',rim:'#ff9b5f'});
  back();
  rect(0,212,960,163,ivory);
  put(138,249,1,-.61*(1-a));c.globalAlpha=a;c.drawImage(logo,-68,-68,136,136);back();
  put(0,31*(1-a));c.globalAlpha=a;type('Sunny Studio',222,246,640,113,dark,'Franklin Gothic Heavy');back();
  if(t>=26){
   for(const d of [-1,1]){
    const h=lift(t,26,39),x=X+42*d,y=207-3*h;
    g.oval(x,y,14*h,9*h,ivory,'#a14729',2*h);
    if(h>.45)for(let j=0;j<2;j++)line([x-4+j*7,y+7,x-4+j*7,y+2],'#a14729',1.7)
   }
  }
  const bx=-65+942*q;
  line([-160,344,[81,308,170,340,296,336],[429,337,492,307,646,334],[738,349,850,330,1002,342]],red,4);
  rect(bx,311,1060,60,ivory);
  ball(bx,337,28,q*29,dark);
  put(0,12*(1-lift(t,24,43)));c.globalAlpha=lift(t,24,43);
  label('Open source.  Yours to direct.',480,409,31,dark,'Franklin Gothic Demi');back()
 }
 texture(createCanvas,.079);c.restore()
}
function poster(){
 const cv=createCanvas(1920,1080),c=cv.getContext('2d');
 c.scale(2,2);c.lineCap=c.lineJoin='round';
 const {put,back,rect,face,label,line,ball,dots,star,texture}=drawing(c);
 rect(0,0,960,540,'#ffd646');dots(0,0,960,540,7,1.2,'#f59b2b');
 star(790,302,323,205,16,red,.07,dark,5);
 face(759,310,3.25,.105,-.72,1);
 line([969,521,[819,454,792,568,612,487],[505,418,563,374,609,416],[645,471,566,492,516,466]],dark,9);
 line([969,521,[819,454,792,568,612,487],[505,418,563,374,609,416],[645,471,566,492,516,466]],red,6);
 ball(532,453,65,.44,dark);
 drawing(c).dot(76,63,36,dark);
 c.drawImage(logo,47,33,59,59);
 label('Sunny Studio',126,62,32,dark,'Franklin Gothic Heavy','left');
 put(49,204,.90,-.045,1);label('NINE',0,0,220,dark,'Impact','left');label('LIVES',0,193,206,dark,'Impact','left');back();
 texture(createCanvas,.18);
 fs.writeFileSync(path+'/poster.jpg',cv.toBuffer('image/jpeg',95))
}
poster();
if(process.argv.includes('--check')){
 const grid=createCanvas(1320,744),p=grid.getContext('2d');
 for(const [i,f] of [0,25,65,118,139,165,202,240,299].entries()){
  const cv=createCanvas(1920,1080);draw(cv.getContext('2d'),f);p.drawImage(cv,(i%3)*440,Math.floor(i/3)*248,440,248)
 }
 fs.writeFileSync(path+'/proof10.jpg',grid.toBuffer('image/jpeg',92))
}else await render('reveal',300,draw);
