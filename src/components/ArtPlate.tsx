import React from 'react';
import {AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BaseScene} from '../types';
import {THEME} from '../theme';

export function ArtPlate({art:a, vertical:v}: {art:NonNullable<BaseScene['art']>;vertical:boolean}) {
  const f=useCurrentFrame();
  const {fps,durationInFrames}=useVideoConfig();
  const t=f/Math.max(1,durationInFrames-1);
  const appear=spring({frame:f,fps,config:{damping:18,stiffness:102}});
  const slide=interpolate(f,[6,22],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  const move=a.motion==='pan' ? `translateX(${(t-.5)*8}%)` :
    a.motion==='tilt' ? `rotate(${-6+t*10}deg)` :
    a.motion==='draft' ? 'none' : `scale(${1+t*.085})`;
  const font=a.face==='mono'?THEME.fonts.mono:a.face==='serif'?'Georgia,serif':THEME.fonts.display;
  return <AbsoluteFill style={{background:a.background,color:a.ink,fontFamily:font,overflow:'hidden'}}>
    <div style={{position:'absolute',inset:0,opacity:.095,backgroundImage:`radial-gradient(${a.ink} 1.2px,transparent 1.5px)`,backgroundSize:'19px 19px'}}/>
    <div style={{position:'absolute',left:v?'14%':'51%',width:v?'72%':'44%',top:v?'8%':'10%',transform:`scale(${.85+.15*appear}) ${move}`,opacity:appear,clipPath:a.motion==='draft'?`inset(0 ${100*(1-slide)}% 0 0)`:undefined}}>
      <Img src={a.image} style={{width:'100%',aspectRatio:'1'}}/>
    </div>
    <div style={{position:'absolute',left:'6%',width:v?'88%':'45%',top:v?'52%':'46%',transform:`translateY(-${v?0:50}%) translateX(${(appear-1)*90}px)`,opacity:appear,textAlign:v?'center':'left'}}>
      <div style={{height:10,width:96,background:a.accent,margin:v?'0 auto 32px':'0 0 42px'}}/>
      <div style={{fontWeight:800,letterSpacing:'-.052em',lineHeight:1.07,fontSize:(a.title.length+a.focus.length>48?76:98)*(v?.88:1),overflowWrap:'anywhere'}}>
        {a.title} <span style={{display:'block',color:a.accent,opacity:slide,transform:`translateY(${(1-slide)*40}px)`}}>{a.focus}</span>
      </div>
    </div>
  </AbsoluteFill>
}
