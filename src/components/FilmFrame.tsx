import React from 'react';
import {AbsoluteFill,Img,useCurrentFrame,useVideoConfig} from 'remotion';
import {BaseScene} from '../types';
import {ProgramFrame} from './ProgramFrame';
import {PixelSet,spriteStrip} from './PixelSet';
import {THEME} from '../theme';

type Props={scene:BaseScene;vertical:boolean};
const smooth=(n:number)=>{const p=Math.min(1,Math.max(0,n));return p*p*(3-2*p)};
const sin=Math.sin;
function RetroActor({x,height,facing,pose,second=false}:{x:number;height:number;facing:number;pose:number;second?:boolean}){
 const src=React.useMemo(()=>spriteStrip(second),[second]);
 return <div style={{position:'absolute',left:x+'%',bottom:'28%',height:height+'%',aspectRatio:'32 / 40',transform:'translateX(-50%) scaleX('+facing+')'}}>
  <div style={{position:'absolute',bottom:'-2%',left:'20%',width:'60%',height:'7%',borderRadius:'50%',background:'#13092988'}}/>
  <AbsoluteFill style={{overflow:'hidden'}}>
   <Img src={src} style={{position:'absolute',left:-100*pose+'%',height:'100%',width:'800%',maxWidth:'none',imageRendering:'pixelated'}}/>
  </AbsoluteFill>
 </div>
}
function Layers({scene,vertical,t,time}:Props&{t:number;time:number}){
 const art=scene.art!,shot=scene.film!,retro=scene.style==='pixel-rpg';
 const {action,camera,number}=shot;
 const dir=number%2===0?1:-1;
 const p=smooth(t),u=smooth((t-.12)/.57),arc=sin(u*Math.PI);
 const cameraX=dir*(p-.5)*(camera==='track'||art.motion==='pan'?14:6);
 const scale=camera==='wide'?1.12-.1*p:camera==='close'?1.15+.12*p:1+.12*p;
 const stride=retro?Math.floor(time*9)/9:time;
 const travel=action==='deliver'?u-1:action==='depart'?smooth((t-.25)/.75):action==='trade'?(u-.5)*.6:0;
 const centered=action==='reveal'||action==='inspect'||action==='lift';
 const height=(vertical?23:42)*(camera==='wide'?.85:camera==='close'?1.16:1);
 const center=50-cameraX*.8,gap=vertical?21:15;
 const walk=action==='deliver'||action==='depart';
 const lead=center+dir*((walk?travel*43:0)-gap),partner=center+dir*gap;
 const hand=height*(vertical?16/9:9/16)*.3;
 const carrying=walk?lead+dir*hand:center+(action==='trade'?dir*(2*u-1)*(gap-hand):0);
 const x=retro?carrying:(centered?50:dir===1?31:69)+dir*travel*50-cameraX*.8;
 const y=retro?72-height*.45-(centered?u*16:0)-arc*3:(action==='lift'?61-25*u:action==='reveal'?66-19*u:51)-arc*3+Math.abs(sin(stride*8))*(travel?2.6:.5);
 const size=(retro?(vertical?15:9):(vertical?76:36))*(camera==='close'?1.32:camera==='wide'?.78:1)*(action==='reveal'?.46+.64*u:1);
 const tilt=art.motion==='tilt'?dir*(p-.5)*16:action==='inspect'?9*sin(time*2.1):travel?4*sin(stride*8):0;
 const otherX=dir===1?71:29;
 const otherY=action==='trade'?56-19*arc:64+2*sin(time*2);
 const otherSize=(retro?(vertical?10:6):(vertical?42:22))*(centered?.8:1);
 const common:React.CSSProperties={position:'absolute',objectFit:'contain',aspectRatio:'1',imageRendering:retro?'pixelated':'auto',filter:'drop-shadow(0 17px 13px #09051640)'};
 return <AbsoluteFill style={{backgroundColor:art.background,overflow:'hidden'}}>
  <Img src={shot.backdrop} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',imageRendering:retro?'pixelated':'auto',transform:'translateX('+(-cameraX*.44)+'%) scale('+(scale+.12)+')'}}/>
  <AbsoluteFill style={{background:'linear-gradient(0deg,#0309208c,transparent 48%),radial-gradient(ellipse at '+(42+cameraX)+'% 30%,'+art.accent+'2b,transparent 67%)'}}/>
  {retro?<React.Fragment>
   <RetroActor x={lead} height={height} facing={dir} pose={walk&&travel!==0&&Math.abs(travel)<1?Math.floor(time*9)%6:t<.72||walk?7:6}/>
   <RetroActor second x={partner} height={height*.95} facing={-dir} pose={t>.4?7:6}/>
  </React.Fragment>:<div style={{position:'absolute',left:x+'%',top:(y+(vertical?16:24))+'%',height:'6%',width:size*.79+'%',background:'#0a111a61',borderRadius:'50%',filter:'blur(13px)',transform:'translate(-50%,-50%)'}}/>}
  <Img src={art.image} style={{...common,left:x+'%',top:y+'%',width:size+'%',transform:'translate(-50%,-50%) rotate('+tilt+'deg) scale('+scale+')',clipPath:art.motion==='draft'?'inset(0 '+(100-100*smooth(t*3))+'% 0 0)':undefined}}/>
  <Img src={shot.foreground} style={{...common,left:(otherX-cameraX*1.35-(action==='trade'?dir*39*u:0))+'%',top:otherY+'%',width:otherSize+'%',transform:'translate(-50%,-50%) rotate('+(dir*arc*13)+'deg) scale('+(scale+.09*p)+')'}}/>
  {Array.from({length:21},(_,i)=><div key={i} style={{position:'absolute',left:(i*37+time*(1+i%4))%104-2+'%',top:(i*13+time*(i%3+2))%105-3+'%',background:art.accent,width:3+i%5,height:3+i%5,borderRadius:retro?0:20,opacity:.24+.21*sin(i+time*2)}}/>)}
  <AbsoluteFill style={{background:'radial-gradient(ellipse at center,transparent 59%,#080A1C66 110%)'}}/>
 </AbsoluteFill>
}
export function FilmFrame({scene,vertical}:Props){
 const frame=useCurrentFrame(),{fps,durationInFrames}=useVideoConfig();
 const time=frame/fps,t=frame/Math.max(1,durationInFrames-1);
 const shot=scene.film!,art=scene.art!;
 const isHd=scene.style==='hd-2d';
 const opening=shot.number===0;
 const opacity=smooth(time*4)*smooth((1-t)*6)*(opening?1-smooth((time-1.7)*2):smooth((t-.45)*8));
 return <AbsoluteFill style={{backgroundColor:art.background,overflow:'hidden'}}>
  {scene.motionCode?<ProgramFrame key={scene.motionCode.hash} scene={scene} vertical={vertical}/>:isHd?<PixelSet scene={scene} vertical={vertical} t={t} time={time}/>:<Layers scene={scene} vertical={vertical} t={t} time={time}/>}
  {(opening||shot.number%3===2)&&<div style={{position:'absolute',top:vertical?'11%':'7%',left:'6%',right:'6%',display:'flex',justifyContent:opening?'center':shot.number%2?'flex-end':'flex-start',opacity,transform:'translateY('+((1-opacity)*-36)+'px)'}}>
   <div style={{color:'#fff4d8',fontFamily:isHd?'Georgia,serif':THEME.fonts.display,fontSize:vertical?46:52,fontWeight:800,lineHeight:1.1,textAlign:'center',letterSpacing:'-.025em',maxWidth:'94%',textShadow:'0 3px 12px #000',padding:'14px 26px',background:'#101222c9',borderBottom:'4px solid '+art.accent,borderRadius:isHd?2:12}}>
    {opening?art.title:art.focus}
   </div>
  </div>}
 </AbsoluteFill>;
}
export function FilmSubtitles({scene,vertical}:Props){
 const frame=useCurrentFrame(),{durationInFrames}=useVideoConfig();
 if(scene.cleanPlate&&!scene.audioFile)return null;
 const words=scene.narration.trim().split(/\s+/);
 const pages=Math.ceil(words.length/(vertical?5:8)),page=Math.floor(frame/durationInFrames*pages);
 const copy=words.slice(Math.round(page*words.length/pages),Math.round((page+1)*words.length/pages)).join(' ');
 return <div style={{position:'absolute',inset:0,display:'flex',justifyContent:'center',alignItems:'end',paddingBottom:vertical?'22%':'4%'}}>
  <span style={{maxWidth:'80%',padding:'10px 25px',background:'#080b18ba',borderRadius:10,color:'#fff9e9',textAlign:'center',fontFamily:THEME.fonts.display,fontSize:vertical?46:40,fontWeight:700,lineHeight:1.33,textShadow:'0 3px 5px #060415'}}>{copy}</span>
 </div>;
}
