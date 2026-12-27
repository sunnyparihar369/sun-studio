
export const {sin:S,cos:C,PI:P,abs:A,max:M,min:N,pow,sqrt,exp}=Math;
export const tau=P*2, sat=x=>N(1,M(0,x)),mix=(a,b,t)=>a+(b-a)*t,
  u=(x,a,b)=>sat((x-a)/(b-a)),smooth=(x,a=0,b=1)=>{let z=u(x,a,b);return z*z*(3-2*z)},
  rand=i=>{let z=S(i*127.1+311.7)*43758.5453;return z-Math.floor(z)},
  mod=(x,v)=>(x%v+v)%v,rgba=(color,a)=>color+Math.round(255*sat(a)).toString(16).padStart(2,'0');
export function key(t,keys){
 let i=0;while(i+2<keys.length&&keys[i+1][0]<t)i++;
 const a=keys[i],b=keys[i+1],s=smooth(t,a[0],b[0]);
 return a.slice(1).map((n,j)=>mix(n,b[j+1],s))
}
export function studio(c){
 const w=c.canvas.width,h=c.canvas.height,v=h>w,W=v?1080:1920,H=v?1920:1080;
 c.setTransform(w/W,0,0,h/H,0,0); c.globalAlpha=1;c.globalCompositeOperation='source-over';
 c.lineJoin='round'; c.lineCap='round';
 function path(pts){
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 }
 function poly(pts,f,edge,width=1){path(pts);c.closePath();if(f){c.fillStyle=f;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}}
 function line(pts,f,width=1){path(pts);c.strokeStyle=f;c.lineWidth=width;c.stroke()}
 function dot(x,y,r,f,ry=r){c.fillStyle=f;c.beginPath();c.ellipse(x,y,M(.01,r),M(.01,ry),0,0,tau);c.fill()}
 function box(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
 function stops(g,colors){colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));return g}
 const grad=(a,b,d,e,...colors)=>stops(c.createLinearGradient(a,b,d,e),colors);
 const rad=(x,y,r,...colors)=>stops(c.createRadialGradient(x,y,0,x,y,r),colors);
 function glow(x,y,r,f,a=.7,ys=1){c.save();c.translate(x,y);c.scale(1,ys);box(-r,-r,2*r,2*r,rad(0,0,r,rgba(f,a),rgba(f,a*.24),rgba(f,0)));c.restore()}
 function shade(a=.65){box(0,0,W,H,rad(W/2,H/2,Math.hypot(W,H)*.51,'#06031400','#06031402',rgba('#07051a',a)))}
 function push(x,y,r=0,sx=1,sy=sx){c.save();c.translate(x,y);c.rotate(r);c.scale(sx,sy)}
 const pop=()=>c.restore();
 function text(str,x,y,size,f='#ffffff',font='Arial',weight=600,align='left',space=0){
  c.save();c.fillStyle=f;c.font=weight+' '+size+'px '+font;c.textAlign=align;c.letterSpacing=space+'px';c.fillText(str,x,y);c.restore()
 }
 return {c,W,H,v,poly,line,box,grad,rad,dot,glow,shade,push,pop,text}
}

// All crops are native drawings. A shot is timed by exposure, independent of output FPS.
export function tile(g,name,index,columns=2){
 const pic=g.images[name],w=pic.width/columns,h=pic.height/columns;
 let left=index%columns*w,top=Math.floor(index/columns)*h,right=left+w;
 if(name==='riposte'){const a=[0,488,1046,1672];left=a[index%3];right=a[index%3+1]}
 return [pic,Math.ceil(left)+4,Math.ceil(top)+4,Math.floor(right-left)-9,Math.floor(h)-9]
}
export function expose(g,rect,x=.5,y=.5,scale=1,dx=0,dy=0){
 const {c,W,H}=g,[im,X,Y,w,h]=rect;
 const z=M(W/w,H/h)*scale,ox=N(dx+W*.5-w*x*z,0),oy=N(dy+H*.5-h*y*z,0);
 const a=M(ox,W-w*z),b=M(oy,H-h*z);
 c.drawImage(im,X,Y,w,h,a,b,w*z,h*z);
 return (u,v)=>[a+u*w*z,b+v*h*z]
}
export function rain(g,t,speed=1,count=340){
 const {W,H,line}=g;
 for(let i=0;i<count;i++){
  const z=.06+rand(i+36)**2,k=t*(z+.75)*speed;
  const x=mod(rand(i+55)*(W+100)-k*347,W+100)-40;
  const y=mod(rand(i+397)*(H+136)+k*1910,H+136)-113;
  line([x,y,x-11*z,y+63*z],rgba('#d7efff',.18*z*rand(i+857)+.07),z*2.1+.35)
 }
}
export function spray(g,t,x,y,velocity,life,count,color,seed=0){
 const {line}=g;
 for(let j=0;j<count;j++){
   const i=j+seed,dt=mod(t+rand(i)*life,life),s=dt/life;
   let vx=(rand(300+i)-.5)*velocity,vy=-(.21+rand(i+876)*.89)*velocity;
   let m=x+vx*dt,n=y+vy*dt+dt*dt*velocity*.93/life;
   line([m,n,m+vx*.008,n+(vy+dt*velocity*1.86/life)*.008],rgba(color,rand(i+39)*.68*(1-s)),.48+rand(i+600)*2.3)
 }
}
export function flash(g,x,y,power,r=600){
 const {c,glow}=g;c.save();c.globalCompositeOperation='lighter';
 glow(x,y,r,'#fe872d',power);glow(x,y,r*1.56,'#ffe390',power,.037);glow(x,y,r*.23,'#fff4be',power);c.restore()
}
const cache=new WeakMap();
export function pixels(g,id,part=0,n=2){
 const pic=g.images[id];if(!cache.has(pic))cache.set(pic,new Map());
 const map=cache.get(pic),key=part+'/'+n;
 if(!map.has(key)){
    const [im,x,y,w,h]=tile(g,id,part,n),m=g.surface(w,h),ctx=m.getContext('2d');
    ctx.drawImage(im,x,y,w,h,0,0,w,h);
    map.set(key,{w,h,data:ctx.getImageData(0,0,w,h).data})
 }
 return map.get(key)
}
