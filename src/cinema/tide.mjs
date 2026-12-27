import {S,C,A,P,M,N,tau,rand,mod,rgba,mix,u,smooth,expose,tile,pixels} from './tools.mjs';
import {raster,section} from './mesh.mjs';
// Cross sections in the reference texture, sampled from nose to tail stock.
const body=[[13,163,167],[22,151,178],[47,136,195],[101,128,199],[157,116,218],[225,116,245],[300,114,261],[371,114,263],[442,112,258],[505,113,244],[563,126,227],[638,143,204],[706,165,192],[732,171,186]];
function swim(g,t,X,Y,size,yaw,pitch,young){
 const tex=pixels(g,'ocean',2),{grid,draw}=raster(g,tex);
 const phase=1.95*t+(young?1.6:0),wave=x=>S(phase-5*x)*x*x*84;
 const F=1970,roll=.062*S(phase);
 function cam(x,y,z,U,V,shade){
   const xx=x-404,h=y-174;
   const yy=C(roll)*h-S(roll)*z,zz=C(roll)*z+S(roll)*h;
   const a=xx*C(yaw)+zz*S(yaw),d=(zz*C(yaw)-xx*S(yaw))*size;
   const k=size*F/(F-d);
   const beam=(.5+.5*C(.043*x+S(y*.073+t)*1.7-2*t))**9;
   return [X+k*(a*C(pitch)-yy*S(pitch)),Y+k*(a*S(pitch)+yy*C(pitch)),F-d,(U-4)/tex.w,(V-4)/tex.h,shade*(1+.22*beam)*(.84+.12*C(.014*x+.5*t))]
 }
 grid(28,92,(u,v)=>{
   const x=13+719*u,[a,b]=section(body,x),r=(b-a)/2,q=P*(v-.5),y=(a+b)/2+r*S(q);
   const z=r*C(q)*.898,cy=y+wave(u);
   // Reconstruct skin under the independently moving pectoral fin.
   const uv=x>259&&x<358&&y>187?x-84:x;
   return cam(x,cy,z,uv,y+(x!==uv?-42:0),1.05+.21*C(q)-.28*S(q))
 });
 // Two broad flukes rotate together about the stock.
 for(const side of [-1,1])grid(15,18,(r,b)=>{
    let length=50+S(P*r)*6,base=730+r*80;
    let x=base-.4*b*length,y=179+side*(7+r*length)*b;
    const twist=.32*S(phase-4.8),q=side*(7+r*length)*b;
    return cam(x,179+wave(1)+(x-730)*twist+q*.62,q*.845+12*C(P*b),x,y,1.13-.25*side)
 });
 grid(15,9,(r,v)=>cam(433+104*r,116-23*v*S(P*r)+wave(.66),7,433+104*r,116-23*v*S(P*r),1.31));
 const fin=[[0,277,317,194],[.17,285,337,234],[.38,297,365,295],[.63,312,377,350],[.91,353,389,407],[1,377,394,422]];
 for(const near of [1,-1])grid(33,9,(s,r)=>{
   const [l,h,y]=section(fin,r),x=mix(l,h,s),length=(y-194)*.83,tilt=.59+.38*S(phase-.7);
   let X=x+length*(near<0?.57:.35+.19*C(phase));
   return cam(X,189+length*C(tilt)+wave(.39),near*(65+S(tilt)*length+S(s*P)*8),x,y,near>0?1:.37)
 });
 draw()
}
export function tide(g,t){
 const {W,H,c,v,box,glow,dot,grad,poly,text,shade}=g;
 const open=smooth(t,0,1.36);
 if(t<1.4){
  expose(g,tile(g,'ocean',0),.593-.034*open,.42,1.27-.225*open);
  glow(W*.52,H*.46,770,'#3daecc',.13+.11*S(t*4))
 }else{
  expose(g,tile(g,'ocean',1),.47,.5,1.02);
  const a=smooth(t,1.4,4.4),x=W*(.638-.154*a-.021*(t-3.6)),y=H*(v?.421:.342);
  const size=v?1.15+.47*(1-a):1.625+1.02*(1-a);
  swim(g,t,x,y+12*S(t*1.9),size,.157*S(t*1.15),.064+.04*C(t),false);
  swim(g,t*1.31,x+size*(295-120*a),y+size*135+60+S(t*1.65)*28,size*.391,-.165*C(t),-.128+.052*C(t*1.4),true);
  box(0,0,W,H,grad(0,0,0,H,'#0075910a','#04557226','#031c3384'));
 }
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<49;i++){
  const a=rand(i),x=W*(.15+.77*a)+52*S(i*3+t*.71),w=rand(i+9)*58;
  poly([x,-10,x+w,-10,x+w+H*(a-.8)*.94,H,x+H*(a-.8)*.94,H],grad(x,0,x,H,rgba('#a4f9ff',.064*rand(i+1)),'#3482bb00'))
 }
 for(let i=0;i<760;i++){
  const a=rand(68+i),x=mod(W*rand(i)-t*112*a+11*S(t*.86+i),W),y=mod(H*rand(460+i)-t*(a*35+5),H);
  dot(x,y,.55+a**5*2,rgba('#b4ecff',.51*rand(226+i)));if(i%25===0)glow(x,y,8+a*17,'#bde7ff',.16)
 }
 c.restore();shade(.47);
 c.globalAlpha=smooth(t,3.34,4.02)*(1-smooth(t,5.55,6));
 const by=H*(v?.756:.854);
 text('THE LONG SWIM',W/2,by,v?76:92,'#fffdf0','Georgia',400,'center',v?9:14);
 text('A MOTHER AND CALF',W/2,by+74,26,'#b9e6e9','Arial',500,'center',7);
 c.globalAlpha=1
}
