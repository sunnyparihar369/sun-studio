// Safe zones and collision thresholds adapted from DoorlessAI (see doorless/LICENSE).
import {overlapMetrics, TEXT_OVERLAP, OBSTACLE_OVERLAP} from './doorless/readcheck.mjs';

export const finishes={
 linen:[.93,0,1],rainstone:[.21,.16,1],brushed:[.32,.88,1],
 matte:[.72,0,1],steel:[.24,.86,1],enamel:[.23,.18,1],brass:[.28,.79,1],
 stone:[.78,.05,1],glass:[.15,.14,.29],paper:[.86,.02,1]
};

// Coordinates are fractions of the viewport. Leave space for Sun Studio's caption layer.
export function safeArea(portrait){
 return portrait?{x0:72/1080,x1:1-72/1080,y0:140/1920,y1:.76}:{x0:.05,x1:.95,y0:72/1080,y1:.76};
}
function labelBox(row,w,h){
 const [,text,x,y,size]=row;
 const width=[...text].reduce((v,c)=>v+(/[ilI.,:!1' |]/.test(c)?.37:/[MW@%]|[^\x00-\x7f]/.test(c)?.99:/[A-Z]/.test(c)?.76:.63),0);
 const dx=(width+1.2)*size/(2*w),dy=.83*size/h;
 return {x0:x-dx,x1:x+dx,y0:y-dy,y1:y+dy};
}
export function drawLabels(ctx,ops,width,height){
 const [w,h]=width<height?[540,960]:[960,540];
 ctx.save();ctx.scale(width/w,height/h);
 for(const row of ops){
  if(row[0]==='cineLens'&&row[6])opticsTitle(ctx,row[6],w<h);
  if(row[0]!=='label')continue;
  const [,text,x,y,size,ink,bg]=row,b=labelBox(row,w,h);
  const span=(b.x1-b.x0)*w;
  ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(b.x0*w,b.y0*h,span,(b.y1-b.y0)*h,.42*size);ctx.fill();
  ctx.fillStyle=ink;ctx.font='bold '+size+'px Arial, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x*w,y*h,span-.88*size);
 }
 ctx.restore();
}

// Project a declared point of interest from world space using the same camera as Three.
// r is a small world-space padding around the point, not a mesh bounding box.
function project([,x,y,z,r],[,cx,cy,cz,tx,ty,tz,fov],aspect){
 const dx=tx-cx,dy=ty-cy,dz=tz-cz,len=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dz);
 const a=x-cx,b=y-cy,c=z-cz;
 const depth=(a*dx+b*dy+c*dz)/len;
 if(depth<=r+.03||depth+r>=300)throw Error('Subject is behind the camera or clipped by the depth range.');
 const right=flat?(dx*c-dz*a)/flat:a;
 const up=flat?(flat*b-dy*(dx*a+dz*c)/flat)/len:-Math.sign(dy)*c;
 const k=.5/(depth*Math.tan(fov*Math.PI/360)),sx=.5+right*k/aspect,sy=.5-up*k;
 return {x0:sx-r*k/aspect,x1:sx+r*k/aspect,y0:sy-r*k,y1:sy+r*k};
}
export function readcheck(ops,w,h){
 const labels=[],subjects=[],area=safeArea(w<h);
 const fit=(b,what)=>{
  if(b.x0<area.x0||b.y0<area.y0||b.x1>area.x1||b.y1>area.y1)throw Error(what+' crosses the safe area or caption band. Reframe for '+(w<h?'portrait':'landscape')+'.');
 };
 for(const op of ops){
  if(op[0]==='label'){
   const box=labelBox(op,w,h);
   fit(box,'Label "'+op[1]+'"');
   if(labels.some(b=>overlapMetrics(b,box)>TEXT_OVERLAP))throw Error('Overlapping labels near "'+op[1]+'".');
   labels.push(box);
  }else if(op[0]==='subject'){
   const b=project(op,ops.find(row=>row[0]==='camera'),w/h);
   fit(b,'Subject');subjects.push(b);
  }
 }
 if(subjects.some(b=>labels.some(l=>overlapMetrics(b,l)>OBSTACLE_OVERLAP)))throw Error('Move the label away from the subject.');
 return {labels:labels.length,subjects:subjects.length};
}

// Printed title for the final composition. The model controls its reveal.
// Keep this in the same overlay pass as labels for review / render parity.
function opticsTitle(ctx,amount,tall){
 const x=tall?270:84,y=tall?694:268;
 ctx.save();ctx.translate(x,y);
 const center=tall?0:140;
 ctx.globalAlpha=amount;
 ctx.translate(center,9*(1-amount));
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#fbfcfd';
 const caps=(text,y,size,space)=>{
  ctx.font='bold '+size+'px Arial, sans-serif';
  let advance=-((text.length-1)*space)/2;
  for(const c of text){ctx.fillText(c,advance,y);advance+=space}
 };
 caps('SUN OPTICS',-65,11,12);
 ctx.font='bold 79px Arial, sans-serif';
 ctx.fillText('ARC 55',0,-2);
 ctx.fillStyle='#c9d3df';caps('F1.4   /   CINE PRIME',63,10,8.4);
 ctx.fillStyle='#ff5c1b';ctx.fillRect(-18*amount,36,36*amount,2.5);
 ctx.restore();
}
