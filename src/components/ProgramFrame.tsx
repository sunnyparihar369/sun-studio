import {drawLabels} from '../explainer.mjs';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {cancelRender,continueRender,delayRender,getRemotionEnvironment,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {paintFrame,validateFrame,takeAssets} from '../motion.mjs';
import {BaseScene} from '../types';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {makeStage} from '../stage.mjs';
import {validateSpace} from '../spatial.mjs';

function Stage({commands,shot,seconds}:{commands:unknown[];shot:BaseScene;seconds:number}){
 const scene=useThree(state=>state.scene);
 const camera=useThree(state=>state.camera);
 const gl=useThree(state=>state.gl);
 const [stage]=useState(()=>makeStage(gl));
 useLayoutEffect(()=>{
  stage.update(scene,camera,commands,seconds,shot.lipSync?.cues||[],shot.art!.background);
 },[scene,camera,stage,commands,shot,seconds]);
 useEffect(()=>()=>stage.dispose(),[stage]);
 return <primitive object={stage.root} dispose={null}/>;
}

// Remotion and Studio play the same checked drawing track. No generated
// JavaScript is ever imported, evaluated or injected into a browser.
export function ProgramFrame({scene,vertical}:{scene:BaseScene;vertical:boolean}){
 const frame=useCurrentFrame(),{durationInFrames,width,height,fps}=useVideoConfig();
 const {hash,frames,spatial}=scene.motionCode!;
 const canvas=useRef<HTMLCanvasElement>(null);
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
   if(!controller.signal.aborted)setTrack(data);
  }
  read().catch(err=>{if(!controller.signal.aborted){fail(err.message);cancelRender(err)}});
  return ()=>{controller.abort();continueRender(handle)};
 },[hash,frames,handle,scene.chapter,scene.motionCode?.assets,spatial]);
 const i=Math.round(frame*(frames-1)/Math.max(1,durationInFrames-1));
 const commands=track?.[Math.max(0,Math.min(frames-1,i))];
 useLayoutEffect(()=>{
  if(!commands)return;
  if(spatial){
   const overlay=canvas.current?.getContext('2d');
   if(overlay){
    overlay.clearRect(0,0,width,height);
    drawLabels(overlay,commands,width,height);
   }
   continueRender(handle);return
  }
  if(!canvas.current)return;
  const ctx=canvas.current.getContext('2d')!;
  paintFrame(ctx,commands,vertical?540:960,vertical?960:540,scene.art!.background,art.current,(w,h)=>{
    const layer=document.createElement('canvas');layer.width=w;layer.height=h;return layer;
  });
  continueRender(handle);
 },[commands,spatial,vertical,handle,scene.art,width,height]);
 if(error)return <div role="alert">{error}</div>;
 if(spatial)return commands?<div style={{width,height,position:'relative',transformOrigin:'top left',transform:'scale('+(vertical?1080:1920)/width+','+(vertical?1920:1080)/height+')'}}>
  <ThreeCanvas width={width} height={height} dpr={1} shadows="percentage" camera={{near:.03,far:300}} gl={{antialias:true,preserveDrawingBuffer:true}}>
   <Stage commands={commands} shot={scene} seconds={frame/fps}/>
  </ThreeCanvas>
  <canvas ref={canvas} width={width} height={height} style={{position:'absolute',inset:0,pointerEvents:'none',width:'100%',height:'100%'}}/>
 </div>:null;
 return <canvas ref={canvas} width={width} height={height} style={{width:'100%',height:'100%',display:'block'}}/>;
}
