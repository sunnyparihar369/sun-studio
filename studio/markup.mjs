import {gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {createCanvas} from '@napi-rs/canvas';
import {paintFrame,validateFrame} from '../src/motion.mjs';
import {validateSpace} from '../src/spatial.mjs';
import {reviewSpace} from './space-review.mjs';

// Only normalized strokes cross the API. Redraw from the checked take.
export function checkMarks(mark,motion){
 const {hash,frame,strokes}=mark??{};
 if(!motion||hash!==motion.hash||!/^[a-f0-9]{64}$/.test(hash)||!Number.isInteger(frame)||frame<0||frame>=motion.frames||
    !Array.isArray(strokes)||!strokes.length||strokes.length>20||strokes.some(s=>!Array.isArray(s)||s.length<2||s.length%2||
    s.some(n=>!Number.isInteger(n)||n<0||n>1000))||strokes.flat().length>4000)throw Error('Select a valid frame and mark the current take.');
 const values=strokes.flat(),xs=values.filter((_,i)=>!(i%2)),ys=values.filter((_,i)=>i%2);
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(n=>n/10);
}

export async function markedFrame(e,index,mark,dir){
 const s=e.scenes[index],m=s.motionCode,box=checkMarks(mark,m);
 const {frame,strokes}=mark,seconds=frame/e.fps;
 const [w,h]=e.format==='9x16'?[540,960]:[960,540];
 const track=JSON.parse(gunzipSync(readFileSync('public/motion/'+m.hash+'.json.gz'),{maxOutputLength:64000000}));
 const ops=track[frame],canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
 if(m.spatial){
  validateSpace(ops);
  const [image]=await reviewSpace(w,h,[[ops,seconds]],s.art.background,s.lipSync?.cues||[]);
  ctx.drawImage(image,0,0);
 }else{
  validateFrame(ops);
  paintFrame(ctx,ops,w,h,s.art.background,{},createCanvas);
 }
 ctx.lineCap=ctx.lineJoin='round';
 for(const points of strokes){
  ctx.beginPath();ctx.moveTo(points[0]*w/1000,points[1]*h/1000);
  if(points.length===2)ctx.lineTo(points[0]*w/1000+.01,points[1]*h/1000);
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i]*w/1000,points[i+1]*h/1000);
  for(const [color,width] of [['#24122b',7],['#ffdc41',4]]){
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
 }
 mkdirSync(dir,{recursive:true});
 const image=join(dir,'markup-'+randomUUID()+'.png');
 writeFileSync(image,canvas.toBuffer('image/png'));
 return {image,hint:'Scene '+(index+1)+', local frame '+frame+' ('+seconds.toFixed(3)+'s at '+e.fps+'fps). Yellow review marks cover [left, top, right, bottom] '+box.join(', ')+' percent. Correct the indicated detail and its motion through adjacent frames. Preserve everything else. Never draw the review marks.'};
}
