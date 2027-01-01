// Shared by Chromium and the optional native Skia canvas. Only opaque,
 // overlay-free film shots qualify. All tracks are checked before drawing.
import {validateFrame,paintFrame} from './motion.mjs';
import {compactTrack,drawTemporal2D} from './cinema/sampling.mjs';
import {validateSpace} from './spatial.mjs';

export function prepare(data,shot){
 if(!Array.isArray(data)||data.length!==shot.motionCode.frames)throw Error('Incomplete drawing track');
 const spatial=shot.motionCode.spatial;
 for(const ops of data){
  if(spatial)validateSpace(ops);
  else{
   validateFrame(ops);
   if(ops.some(row=>row[0]==='take'))throw Error('Image-backed animation disabled');
  }
 }
 return compactTrack(data);
}

export function canvasPlayer(factory,width,height){
 const canvas=factory(width,height),ctx=canvas.getContext('2d'),buffer=factory(width,height);
 const [w,h]=width>height?[960,540]:[540,960];
 function paint(track,shot,i,fps){
  const m=shot.motionCode;
  drawTemporal2D(ctx,track,i,i/fps,fps,m.renderMode,m.analysis.audit.cutFrames,
   (target,ops)=>paintFrame(target,ops,w,h,shot.art.background,{},factory),buffer);
  return canvas;
 }
 return {paint};
}

export function held(track,i,mode){
 if(i<1||track[i]!==track[i-1])return false;
 return mode==='live'||(track[i-2]===track[i]&&track[i+1]===track[i]);
}
