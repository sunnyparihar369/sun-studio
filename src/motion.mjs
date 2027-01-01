// Trusted playback shared by the low-resolution inspector and Remotion.
// Takes are selected from a fixed catalogue. User programs cannot supply a path.
import {library,paint as renderTake} from './cinema/library.mjs';
import {drawStudy} from './cinema/light.mjs';
import {drawLabels} from './explainer.mjs';
import {drawChase} from './cinema/nine.mjs';
export function takeAssets(track){
 const names=new Set();
 for(const ops of track)if(ops[0]?.[0]==='take'){
   for(const key of library[ops[0][1]].assets)names.add(key)
 }
 return [...names].sort()
}
const arities={chase:2,study:3,take:2,rect:6,oval:5,line:6,curve:10,poly:2,gradient:6,push:6,pop:0};
const paint=/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=50000;
function labelContrast(ink,bg){
 const light=color=>{
  const hex=color.length===4?color.slice(1).replace(/./g,'$&$&'):color.slice(1);
  return [.2126,.7152,.0722].reduce((total,k,i)=>{
   const c=parseInt(hex.slice(2*i,2*i+2),16)/255;
   return total+k*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },.05);
 };
 const ratio=light(ink)/light(bg);
 return Math.max(ratio,1/ratio);
}
export function validateFrame(commands){
 if(!Array.isArray(commands)||commands.length<1||commands.length>3200)throw Error('Expected 1–3200 drawing operations per frame');
 let depth=0,points=0,labels=0;
 for(const command of commands){
  if(!Array.isArray(command))throw Error('Invalid drawing command');
  const [op,...a]=command;
  if(op==='label'){
   const [text,x,y,size,ink,bg]=a;
   if(++labels>6||a.length!==6||typeof text!=='string'||!text.trim()||text.length>60||/[\x00-\x1f]/.test(text)||
      ![x,y,size].every(finite)||x<0||x>1||y<0||y>1||size<15||size>60||
      ![ink,bg].every(c=>typeof c==='string'&&/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(c))||labelContrast(ink,bg)<3)
    throw Error('Use at most 6 short labels, normalized x/y, size 15–60 and contrasting hex colors.');
   continue;
  }
  if(typeof op!=='string'||!Object.hasOwn(arities,op)||arities[op]!==a.length)throw Error('Unknown drawing command or argument count');
  if(op==='chase'){
   if(command!==commands[0]||!Number.isInteger(a[0])||a[0]<1||a[0]>9||
      !finite(a[1])||a[1]<0||a[1]>1)throw Error('Use one Nine Lives chapter (1–9) and normalized time');
   continue
  }
  if(op==='study'){
   if(command!==commands[0]||!['orbit','medusa'].includes(a[0])||
      !a.slice(1).every(n=>finite(n)&&n>=0&&n<=1))throw Error('Begin with a light study and normalized time and warmth');
   continue
  }
  if(op==='take'){
   if(command!==commands[0]||typeof a[0]!=='string'||!Object.hasOwn(library,a[0])||
      !finite(a[1])||a[1]<0||a[1]>1)throw Error('Begin with a known take and a time in [0,1]');
   continue
  }
  if(op==='push'){
   if(++depth>20||Math.abs(a[3])>30||Math.abs(a[4])>30||a[5]<0||a[5]>1)throw Error('Invalid transform or opacity');
  }else if(op==='pop'){
   if(--depth<0)throw Error('Unexpected pop');
  }else{
   for(let i=0;i<(op==='gradient'?2:1);i++){
    const color=a.pop();
    if(typeof color!=='string'||!paint.test(color))throw Error('Use only hex colors in '+op);
   }
   if(op==='poly'){
    const p=a.pop();
    if(!Array.isArray(p)||p.length<6||p.length%2||!p.every(finite)||(points+=p.length)>40000)throw Error('Use a flat polygon of x,y pairs');
   }
   if((op==='oval'&&(a[2]<0||a[3]<0))||(op==='rect'&&a[4]<0)||(['line','curve'].includes(op)&&a.at(-1)<=0))throw Error('Invalid size in '+op);
  }
  if(!a.every(finite))throw Error('Non-finite or out-of-range coordinate in '+op);
 }
 if(depth)throw Error('Balance each push with pop');
 return commands;
}
export function paintFrame(ctx,commands,w,h,bg,images,surface){
 ctx.save();
 ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 ctx.lineJoin='round';ctx.lineCap='round';
 let hasLabels=false;
 for(const [op,a,b,c,d,e,f,g,h2,i,j] of commands){
  switch(op){
   case 'label':hasLabels=true;break;
   case 'study':drawStudy(ctx,w,h,a,b,c);break;
   case 'chase':drawChase(ctx,w,h,a,b,surface);break;
   case 'take':
    if(!images||!surface)throw Error('Missing artwork for '+a);
    renderTake(a,ctx,images,b*library[a].seconds,surface);
    break;
   case 'push':ctx.save();ctx.translate(a,b);ctx.rotate(c);ctx.scale(d,e);ctx.globalAlpha*=f;break;
   case 'pop':ctx.restore();break;
   case 'rect':ctx.fillStyle=f;if(e){ctx.beginPath();ctx.roundRect(a,b,c,d,e);ctx.fill()}else ctx.fillRect(a,b,c,d);break;
   case 'oval':ctx.fillStyle=e;ctx.beginPath();ctx.ellipse(a,b,c,d,0,0,Math.PI*2);ctx.fill();break;
   case 'poly':ctx.fillStyle=b;ctx.beginPath();ctx.moveTo(a[0],a[1]);for(let k=2;k<a.length;k+=2)ctx.lineTo(a[k],a[k+1]);ctx.closePath();ctx.fill();break;
   case 'line':ctx.strokeStyle=f;ctx.lineWidth=e;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();break;
   case 'curve':ctx.strokeStyle=j;ctx.lineWidth=i;ctx.beginPath();ctx.moveTo(a,b);ctx.bezierCurveTo(c,d,e,f,g,h2);ctx.stroke();break;
   case 'gradient':{
    const grad=ctx.createLinearGradient(a,b,c,d);
    grad.addColorStop(0,e);grad.addColorStop(1,f);ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);break;
   }
  }
 }
 if(hasLabels)drawLabels(ctx,commands,w,h);
 ctx.restore();
}
