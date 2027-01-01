import {drawLabels} from '../explainer.mjs';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {cancelRender,continueRender,delayRender,getRemotionEnvironment,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {paintFrame,validateFrame,takeAssets} from '../motion.mjs';
import {BaseScene} from '../types';
import {createPlayer} from '../stage.mjs';
import {compactTrack,drawTemporal2D} from '../cinema/sampling.mjs';
import {validateSpace} from '../spatial.mjs';

// Remotion and Studio play the same checked drawing track. No generated
// JavaScript is ever imported, evaluated or injected into a browser.
export function ProgramFrame({scene,vertical}:{scene:BaseScene;vertical:boolean}){
 const frame=useCurrentFrame(),{durationInFrames,width,height,fps}=useVideoConfig();
 const {hash,frames,spatial}=scene.motionCode!;
 const canvas=useRef<HTMLCanvasElement>(null);
 const space=useRef<HTMLCanvasElement>(null);
 const buffer=useRef<HTMLCanvasElement|null>(null);
 const player=useRef<ReturnType<typeof createPlayer>|null>(null);
 const mode=getRemotionEnvironment().isRendering?scene.motionCode?.renderMode??'live':'live';
 const cuts=scene.motionCode?.analysis?.audit?.cutFrames;
 useLayoutEffect(()=>{
  if(!spatial||!space.current)return;
  const gl=createPlayer(space.current);player.current=gl;
  return ()=>{gl.dispose();player.current=null};
 },[spatial]);
 const art=useRef<Record<string,HTMLImageElement>>({});
 const [track,setTrack]=useState<unknown[][]>();
 const [error,fail]=useState('');
 const [handle]=useState(()=>delayRender('Reading animated shot '+scene.id));
 useEffect(()=>{
  const controller=new AbortController();
  async function read(){
   if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid motion track');
   const response=await fetch(staticFile('motion/'+hash+'.json.gz'),{signal:controller.signal});
   if(!response.ok||!response.body)throw Error('Missing animation for '+scene.chapter);
   const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
   if(!Array.isArray(data)||data.length!==frames)throw Error('Incomplete motion track');
   for(const commands of data)(spatial?validateSpace:validateFrame)(commands);
   if(spatial&&!controller.signal.aborted){
    await player.current!.loadModels(data,async id=>{
     const result=await fetch(staticFile('models/'+id+'.glb'),{signal:controller.signal});
     if(!result.ok)throw Error('Missing GLB '+id);
     return result.arrayBuffer();
    });
   }
   if(!spatial){
    const dependencies=takeAssets(data);
    if(dependencies.length&&(getRemotionEnvironment().isRendering||!scene.motionCode?.assets?.length)){
      throw Error('Image-backed takes are restricted to archived previews.');
    }
    const artwork=await Promise.all(dependencies.map(async name=>{
     const image=new Image();
     image.src=staticFile('cinema/'+name+'.png');
     await image.decode();
     return [name,image] as const
    }));
    if(controller.signal.aborted)return;
    art.current=Object.fromEntries(artwork);
   }
   if(!controller.signal.aborted)setTrack(compactTrack(data));
  }
  read().catch(err=>{if(!controller.signal.aborted){fail(err.message);cancelRender(err)}});
  return ()=>{controller.abort();continueRender(handle)};
 },[hash,frames,handle,scene.chapter,scene.motionCode?.assets,spatial]);
 const i=Math.round(frame*(frames-1)/Math.max(1,durationInFrames-1));
 const commands=track?.[Math.max(0,Math.min(frames-1,i))];
 useLayoutEffect(()=>{
  if(!commands||!track)return;
  if(spatial){
   player.current!.paint(track,i,frame/fps,fps,mode,cuts??[],scene.lipSync?.cues||[],scene.art!.background,width,height);
   const overlay=canvas.current?.getContext('2d');
   if(overlay){
    overlay.clearRect(0,0,width,height);
    drawLabels(overlay,commands,width,height);
   }
   continueRender(handle);return
  }
  if(!canvas.current)return;
  const ctx=canvas.current.getContext('2d')!;
  buffer.current??=document.createElement('canvas');
  drawTemporal2D(ctx,track,i,frame/fps,fps,mode,cuts??[],(target,ops)=>{
   paintFrame(target,ops,vertical?540:960,vertical?960:540,scene.art!.background,art.current,(w,h)=>{
    const layer=document.createElement('canvas');layer.width=w;layer.height=h;return layer;
   });
  },buffer.current);
  continueRender(handle);
 },[commands,spatial,vertical,handle,scene.art,scene.lipSync,width,height,i,frame,fps,track,mode,cuts]);
 if(error)return <div role="alert">{error}</div>;
 if(spatial)return <div style={{width,height,position:'relative',transformOrigin:'top left',transform:'scale('+(vertical?1080:1920)/width+','+(vertical?1920:1080)/height+')'}}>
  <canvas ref={space} data-take={hash} data-frame={commands?i:undefined} style={{display:'block',width,height}}/>
  <canvas ref={canvas} data-take={hash} data-frame={commands?i:undefined} width={width} height={height} style={{position:'absolute',inset:0,pointerEvents:'none',width:'100%',height:'100%'}}/>
 </div>;
 return <canvas ref={canvas} data-take={hash} data-frame={commands?i:undefined} width={width} height={height} style={{width:'100%',height:'100%',display:'block'}}/>;
}
