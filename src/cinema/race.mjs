import {S,C,A,P,M,N,tau,rand,mod,rgba,mix,u,smooth,expose,tile,pixels,flash,key,spray,exp} from './tools.mjs';
import {raster,section} from './mesh.mjs';
const mats=new WeakMap();
function finish(g,metal){
 const t=pixels(g,'circuit',3);
 if(!metal)return t;
 if(!mats.has(t)){
  const data=t.data.slice();
  for(let j=0;j<data.length;j+=4){
   const r=data[j],a=data[j+1],b=data[j+2];
   if(a>r*1.15&&a>b*1.1)continue;
   if(r>b*1.23&&a>b*.94&&a>r*.188){
    let v=r*.54+a*.37+b*.23;
    data[j]=v*.91;data[j+1]=v*.98;data[j+2]=v*1.08
   }
  }
  mats.set(t,{...t,data})
 }
 return mats.get(t)
}
// Offset in metres from the circuit centreline and distance from the chase rig.
function car(g,t,cam,lat,d,metal,yaw){
 const {W,H,c,dot,glow,line,poly}=g;
 const {project,focus,F}=cam;
 const [cx,cy]=project(lat,0,d),s=F/d;
 if(cx<-1.35*s||cx>W+s*1.35)return;
 const [wl,wr]=[-1,1].map(k=>project(lat+k*.852,0,d));
 // Tire shadows, diffuse spray and elongated lamp reflections live on the road.
 glow(cx,cy+1,s*1.43,'#03080d',1,.177);
 dot(cx,cy-4,s*1.027,'#050913ed',s*.036);
 for(const k of [-1,1]){
  const p=project(lat+k*.61,0,d);
  glow(p[0],cy+.2*s,.13*s,'#ed461f',.62,3.7);
  for(let j=0;j<32;j++){
    const r=rand(j+18),x=p[0]+s*(k*.22*r+(rand(j)-.5)*.13);
    line([x,cy+s*r,x+rand(j)*17,cy+s*r],rgba('#ff4433',.49*(1-r)),rand(j+91)*6+.52)
  }
 }
 // Calibrated rear texture, distinct roof, deck, bumper, wing, rims and diffuser depths.
 const {grid,draw}=raster(g,finish(g,metal)),bounce=.0045*S(t*51+d)+.0032*C(t*84);
 const shape=[[20,.035],[84,1.36],[158,.75],[192,.51],[220,.206],[302,.1],[354,.022],[401,.112],[454,.113]];
 function local(U,V,z,color=1){
    const x=(U-418)/345,y=(455-V)/345;
    const [m,n]=project(lat+x*C(yaw)+S(yaw)*z,y+bounce,d+x*S(yaw)+C(yaw)*z);
    return [m,n,d+z+x*S(yaw),(U-4)/827,(V-4)/461,color]
 }
 grid(49,80,(u,v)=>{
   const x=52+730*u,y=82+374*v,s=A(2*u-1),z=section(shape,y)[0];
   return local(x,y,z+.23*s**5,.96+.09*S(t*5-7*u)+.07*C(29*u+t*11))
 });
 for(let k of [-1,1]){
  grid(8,3,(u,v)=>local(418+k*153+13*u,64+140*v,.043+v*.29,.82));
 }
 grid(8,38,(u,v)=>local(55+724*u,20+55*v,.028,1.05));
 draw();
 const brake=metal?1.04-smooth(t,2.59,3.2)*.52:.61+.22*S(t*3.5);
 c.save();c.globalCompositeOperation='lighter';
 for(const k of [-1,1]){
   let [x,y]=local(418+k*220,232,.203);
   glow(x,y,s*.395,'#f22c10',brake,.25);
   glow(x,y,s*.9,'#d5230b',brake*.4,.041)
 }
 c.restore();
 if(d>7){
    c.save();c.globalAlpha=.29*smooth(d,7,23);
    glow(cx,cy-.51*s,1.48*s,'#899caf',.94,.68);c.restore()
 }
 for(const [X,Y] of [wl,wr]){
    const side=X<cx?-1:1;
    for(let j=0;j<71;j++){
     let life=mod(t*3.44+rand(j),1),a=rand(j+27),w=s*(.09+life*(.31+a*.33));
     const x=X+side*s*(life*(.04+a*.65))+S(j*5)*life*s*.52,y=Y-s*life*(rand(j+18)-.08)*.93;
     if(j<35)glow(x,y,w*1.73,'#d9e2ea',.17*(1-life),.99);
     else line([x,y,x+side*w*.22,y-w*.028],rgba('#dae8e7',.65*(1-life)),.54+rand(j)*2)
    }
 }
}
function chase(g,t){
 const {c,W,H,v,box,dot,line,grad,glow,poly}=g;
 const T=t-1.22,speed=46.7,progress=T*speed;
 const [D,X,Z,V]=key(T,[
  [0,4.26,-.9,12.25,1.2],[.84,5.97,-.67,9.27,1.43],[1.7,7.4,-1.48,7.65,1.37],
  [2.63,10.29,-1.52,5.09,1.31],[3.31,13.47,-.76,3.55,2.36],[4.17,17.38,.47,1.06,4.98]
 ]);
 const F=v?1340:1910,focus=(v?(.27+.36*smooth(t,3,4.2)):.31)*X+(v?.076:0),camHeight=.77+.032*S(t*4.8)+.006*S(t*53);
 const x0=W*.5-focus*F/16+S(68*t)*1.45,y0=H*(v?.468:.478)+S(40*t)*2.4;
 const project=(x,y,z)=>[x0+(x-focus)*F/z,y0+(camHeight-y)*F/z];
 const cam={project,F,focus};
 const im=g.images.track;
 // The skyline stays at infinity. Perspective samples approach on a plane at y=0.
 const width=M(W*1.34,H*2.32),h=width*im.height/im.width;
 c.drawImage(im,x0-width*.5,y0-h*.538,width,h);
 // Project asphalt onto the moving ground in strips.
 const horizon=im.height*.538,w=im.width;
 c.save();c.imageSmoothingQuality='low';
 for(let Y=Math.ceil(y0)+2;Y<H;Y+=2){
   const dy=Y-y0,z=F*camHeight/dy;
   const q=mod(z+progress,14)/14,a=horizon+159+20*S(2.8*(progress+z)) + 8*S(6.87*(progress+z));
   const dw=534;
   const sc=.861+dy/H*.55;
   c.drawImage(im,w*.5-dw,645+46*(dy/H),dw*2,2,x0-width*.5*sc,Y,width*sc,2.04);
   c.globalAlpha=.436;
   c.drawImage(im,w*.5-dw,a,dw*2,1.4,x0-width*.5*sc,Y,width*sc,2.04);
   c.globalAlpha=1;
 }
 c.restore();
 // Tonal bands and luminous markings on the near road
 for(let i=0;i<910;i++){
   const a=rand(i),x=(a-.5)*18,z=mod(rand(i+991)*72-progress,72)+.81;
   const m=project(x,0,z),n=project(x,0,z+.72);
   if(m[1]<H+170)line([...m,...n],rgba(i%2?'#aebdc2':'#0e151c',rand(i+81)*.29),1.6+rand(i+311)*4.8)
 }
 for(let side of [-1,1])for(let j=17;j>=0;j--){
   const z=2.3+mod(j*6-progress,108),k=F/z;
   const tri=(x1,x2,y1,y2,f,length=6)=>poly([...project(x1*side,y1,z),...project(x2*side,y2,z),...project(x2*side,y2,z+length),...project(x1*side,y1,z+length)],f);
   tri(5.1,5.27,.001,.001,'#d3ccc7c2');tri(5.27,6.06,0,0,j%2?'#93413ad8':'#c0b7aeb3');
   tri(6.11,10,.005,.005,'#222b2fbb');
   for(let a=0;a<3;a++)tri(7,7,.06+a*.237,.277+a*.237,'#19273385');
   tri(7,7,.593,.644,'#fff8d570');tri(7,7,.19,.62,'#d2d2c785',.187);
   if(j%3===0){
    const p=project(side*7.1,5.61,z),q=project(side*7.1,.37,z);
    line([...p,...q],'#283039',k*.097);
    line([p[0]-k*.21,p[1],p[0]+k*.21,p[1]],'#fff7d7',k*.19);
    glow(...p,k*1.1,'#ffa757',.86);
    const m=project(side*4.49,0,z);glow(...m,k*.24,'#ff9655',.51,3.37)
   }
   for(let k of [-1,1])tri(2.09*k,2.8*k,0,0,'#dbd8c872',.11)
 }
 glow(x0,y0,F*.19,'#dba578',.43,.247);
 const cars=[[X,D,false,-.018+.02*S(t*3.2)],[V,Z,true,.026]];
 cars.sort((a,b)=>b[1]-a[1]);
 for(const p of cars)car(g,t,cam,...p);
 for(let i=0;i<237;i++){
   let a=rand(i)*tau,r=mod(t*.94+rand(i+613),1.22),m=W*.78*r;
   const x=x0+C(a)*m,y=y0+S(a)*m;
   line([x,y,x+C(a)*58*r,y+S(a)*58*r],rgba('#dce4ec',.53*r*rand(i+776)),.3+r*.88)
 }
}
export function race(g,t){
 const {W,H,v,c,glow,line,dot,poly,shade,grad,box}=g;
 if(t<.623){
   const p=expose(g,tile(g,'circuit',0),.49,.48,1.047+.045*t,S(t*91)*6,C(t*115)*7);
   const [x,y]=p(.46,.756);spray(g,t,x,y,2110,.26,336,'#e8f0ff');
   for(let i=0;i<113;i++){
    let X=mod(rand(i)*W+t*2800,W),k=rand(i+6),Y=H*(.74+k*.26);
    line([X,Y,X-98,Y-36],rgba('#c5e3f9',k*.26),1+k*2.4)
   }
 }else if(t<1.233){
   const p=expose(g,tile(g,'circuit',1),.526,.49,1.057+.058*S(t*2),S(t*85)*3,C(t*96)*3);
   const [x,y]=p(.518,.344);glow(x,y,W*.14,'#ff3f37',.35,.14);
   for(let i=0;i<650;i++){
    const x=rand(i)*W,y=mod(rand(581+i)*H-87*t,H);
    if(y<H*.61)dot(x,y,rand(147+i)*3,rgba('#bad1db',.61*rand(512+i)))
   }
 }else if(t<5.29){
  chase(g,t)
 }else{
   const a=u(t,5.29,6),p=expose(g,tile(g,'circuit',2),.428-.118*a,.59,1.195-.15*a,0,4*S(t*78));
   const [x,y]=p(.578,.645);spray(g,t,x,y,827,.46,264,'#f5f4e1');
   for(const px of [.159,.39])glow(...p(px,.538),310,'#ffeba3',.71,.11);
   for(let i=0;i<134;i++){
    let X=mod(rand(i)*W+t*3602,W),Y=rand(i+130)*H;
    if(Y<H*.313||Y>H*.8)line([X,Y,X+105,Y-5],rgba('#fbf7ee',.31*rand(i+86)),rand(i+145)*2.4)
   }
 }
 shade(.39)
}
