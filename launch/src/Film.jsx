import React from 'react';
import {AbsoluteFill,Sequence,useCurrentFrame,OffthreadVideo,Img,staticFile} from 'remotion';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import {cast} from '../../studio/cast.mjs';

const gold='#ffbe44',white='#fff7e9',night='#09090c',font='"Plus Jakarta Sans Variable",sans-serif',mono='"JetBrains Mono Variable",monospace';
const clip=v=>Math.max(0,Math.min(1,v)),r=(v,a,b)=>clip((v-a)/(b-a)),ease=(v,a,b)=>1-(1-r(v,a,b))**4;
const smooth=(v,a,b)=>{const x=r(v,a,b);return x*x*x*(10+x*(-15+x*6))};
const box=(left=0,top=0,width='100%',height='100%')=>({position:'absolute',left,top,width,height});
const tx=(x=0,y=0,s=1,a=0)=>'translate('+x+'px,'+y+'px) rotate('+a+'deg) scale('+s+')';
const align={display:'flex',justifyContent:'center',alignItems:'center'};
const inset={borderRadius:32,boxShadow:'0 48px 98px #0008, 0 0 0 2px #fff2',overflow:'hidden'};
const Movie=({name,start=0,style={}})=><OffthreadVideo muted trimBefore={start} src={staticFile(name+'.mp4')} style={{...box(),objectFit:'cover',...style}}/>;
const Cover=({alpha,color='#fff5db'})=><div style={{...box(),background:color,opacity:alpha}}/>;
const Dot=({x,y,d,alpha=1})=><div style={{...box(x-d/2,y-d/2,d,d),borderRadius:'50%',background:gold,boxShadow:'0 0 16px #fa5',opacity:alpha}}/>;
function OrbitLines({f,light=false}){
 const y=1420-f*.71;
 return <AbsoluteFill style={{overflow:'hidden',background:light?'radial-gradient(ellipse at 45% 0%,#fff0ad,#ffcb55 53%,#f89023)':'radial-gradient(ellipse at 50% 117%,#733209 0%,#23140f 31%,#08080b 69%)'}}>
 <svg width="1920" height="1080" style={{position:'absolute',transform:'rotate(-10deg)'}}>
 {Array.from({length:18},(_,i)=>{
  const h=814+i*14;
  return <ellipse key={i} cx={943} cy={y} rx={1580+i*8} ry={h} fill="none" stroke={light?'#fffae4':'#ffb23b'} strokeOpacity={i===6?.76:.13} strokeWidth={i===6?2:1}
   transform={'rotate('+((i-6)*.7+f*.038)+' 943 '+y+')'}/>
 })}
 </svg>
 {Array.from({length:68},(_,i)=><Dot key={i} d={i%4+1} x={(i*641+27*Math.sin(i*i)+f*.27)%1920} y={((i*963.7-f*.51+1080)%1080)} alpha={(light?.94:.64)*(.67+.32*Math.cos(i+f*.045))}/>)}
 </AbsoluteFill>
}
function Words({f,text,x=0,y=0,width=1920,size=108,color=white,center=false,weight=780,delay=2}){
 return <div style={{...box(x,y,width,size*1.34),display:'flex',alignItems:'center',justifyContent:center?'center':'flex-start',color,fontSize:size,fontWeight:weight,letterSpacing:'-.063em',whiteSpace:'nowrap',lineHeight:1.27}}>
 {text.split(' ').map((w,i)=>{
  const a=ease(f,delay*i,delay*i+20);
  return <span key={i} style={{display:'inline-block',overflow:'hidden',padding:'0 .055em .055em',marginRight:'.12em',marginLeft:'-.055em'}}>
   <span style={{display:'inline-block',opacity:a,transform:tx(0,1.14*(1-a)*size)}}>{w}</span></span>
 })}
 </div>
}
function Mark({f,final=false}){
 const a=ease(f,0,18),b=smooth(f,6,24),x=960-433*b;
 return <AbsoluteFill style={{overflow:'hidden'}}>
 <OrbitLines f={f}/>
 <div style={{...box(0,0,1920,1080),transform:tx(0,-38*b,.98+.043*(1-Math.exp(-f/50)))}}>
 <div style={{...box(0,456,1920,174),clipPath:'inset(0 '+(100-100*b)+'% 0 0)'}}>
  <div style={{...box(653,0),fontSize:142,letterSpacing:'-.078em',fontWeight:795,lineHeight:1.15,transform:tx(211*(1-b),0)}}>Sunny <span style={{fontWeight:510}}>Studio</span></div>
 </div>
 <Img src={staticFile('sunny.svg')} style={{...box(x-106,434,212,212),opacity:r(f,0,5),transform:tx(0,0,1+2.7*(1-a),-85*(1-a))}}/>
 <div style={{...box(0,691,1920,64),...align,gap:22,opacity:ease(f,15,32),transform:tx(0,25*(1-ease(f,15,32))),fontWeight:510,fontSize:43,letterSpacing:'-.035em'}}>
 {final?<><span style={{color:gold}}>Make it yours.</span><span style={{color:'#ffe4ae88'}}> / </span><span>Open source under MIT</span></>:<>An open-source animation studio</>}
 </div>
 </div>
 <Cover alpha={.82*(1-r(f,0,7))}/>
 </AbsoluteFill>
}
function Dawn(){
 const f=useCurrentFrame();
 return <AbsoluteFill>
 <Movie name="orbit" start={1}/>
 <div style={{...box(),opacity:1-smooth(f,92,118)}}>
 <div style={{...box(0,190,1920,97),...align,fontSize:67,fontWeight:570,letterSpacing:'-.045em'}}>
 {['Follow','the','light.'].map((s,i)=>{
  const p=ease(f,10+i*8,39+i*8);
  return <span key={s} style={{margin:'0 9px',color:i===2?gold:white,transform:tx(0,29*(1-p),.96+.04*p),opacity:p}}>{s}</span>
 })}
 </div></div>
 <Cover alpha={.68*(1-r(f,0,12))} color="#010308"/>
 <Cover alpha={.7*r(f,131,135)}/>
 </AbsoluteFill>
}
function Optic(){
 const f=useCurrentFrame();
 return <AbsoluteFill>
 <Movie name="arc" style={{transform:tx(-65,0,1.21-.115*ease(f,0,40))}}/>
 <Cover alpha={.8*(1-r(f,0,5))}/>
 <Cover alpha={r(f,39,45)**2}/>
 </AbsoluteFill>
}
const Brand=()=> <Mark f={useCurrentFrame()}/>;
const End=()=> <Mark f={useCurrentFrame()} final/>;
// Screen captures are in CSS pixels at device scale 2. Crop only the
// controls in focus. The player itself always keeps the source aspect.
function Panel({name,crop:[x,y,w,h],left,top,scale,style={},children}){
 return <div style={{...box(left,top,w*scale,h*scale),...inset,...style}}>
 <div style={{...box(0,0,w,h),transformOrigin:'0 0',transform:'scale('+scale+')'}}>
 <Img src={staticFile(name+'.png')} style={{...box(-x,-y,1520,970)}}/>{children}
 </div></div>
}
function Pointer({x,y,down=0,scale=1,alpha=1}){
 return <div style={{...box(x,y,70,80),opacity:alpha,transform:tx(0,0,scale*(1-.15*Math.sin(down*Math.PI))),transformOrigin:'0 0'}}>
 <div style={{...box(-51,-51,102,102),borderRadius:'50%',border:'5px solid '+gold,opacity:down===0?0:1-down,transform:tx(0,0,.2+down)}}/>
 <svg width="61" height="75" viewBox="0 0 61 75" style={{filter:'drop-shadow(1px 4px 4px #0007)'}}><path d="M4 4L53 39 33 41 46 65 34 71 22 47 4 61Z" strokeLinejoin="round" strokeWidth="5" fill="#fff" stroke="#171517"/></svg>
 </div>
}
function Typing({f,duration,words,x,y,w,background,size=14}){
 const n=Math.floor(clip(f/duration)*words.length);
 return <div style={{...box(x,y,w,28),background,color:'#f9f8f6',fontSize:size,display:'flex',alignItems:'center',fontWeight:500,letterSpacing:'-.021em'}}>
 <span>{words.slice(0,n)}</span><span style={{height:16,borderRight:'1.5px solid #ffbd42',opacity:f<duration||f%24<12?1:0}}/>
 </div>
}
function Brief(){
 const f=useCurrentFrame(),p=ease(f,0,23);
 return <AbsoluteFill>
 <OrbitLines f={f} light/>
 <Words f={f} text="Start with" x={128} y={361} size={119} color={night}/>
 <Words f={f-5} text="an idea." x={128} y={491} size={119} color="#883401"/>
 <Panel name="idea" crop={[474,31,572,320]} left={794} top={240} scale={1.8} style={{transform:tx(177*(1-p)-f*.25,72*(1-p),.981+f*.00034,4-4*p),opacity:p}}>
  <Typing f={f-16} duration={56} words="Follow the light from orbit to the deep sea." x={507-474} y={255-31} w={475} background="#111215"/>
 </Panel>
 </AbsoluteFill>
}
function Crew(){
 const f=useCurrentFrame();
 return <AbsoluteFill style={{background:'radial-gradient(ellipse at 50% 15%,#34200e,#100d0c 50%,#06070a)'}}>
 <Words text="Meet your crew." size={105} center f={f+2} y={59}/>
 {cast.map(({role,src},i)=>{
  const row=Math.floor(i/6),col=i%6,p=ease(f,2+col*2+row*6,22+col*2+row*6);
  const lift=11*Math.sin(i*1.43+f*.082),z=1+.067*Math.sin(f*.09-i);
  return <div key={role} style={{...box(51+303*col,265+row*364,304,320),opacity:p,transform:tx(0,98*(1-p))}}>
   <div style={{...box(43,181,218,64),borderRadius:'50%',background:'radial-gradient(ellipse,#0009,transparent 70%)'}}/>
   <Img src={staticFile(src.slice(1))} style={{...box(35,0,234,234),objectFit:'contain',transform:tx(0,lift,z*(.75+.25*p),-4*Math.cos(i*2.9+f*.07))}}/>
   <div style={{...box(0,253,304,44),fontSize:29,textAlign:'center',fontWeight:625,letterSpacing:'-.035em',color:i===0?gold:white}}>{role}</div>
  </div>
 })}
 </AbsoluteFill>
}
function Director(){
 const f=useCurrentFrame(),a=ease(f,0,19),p=smooth(f,75,90);
 return <AbsoluteFill>
 <OrbitLines f={f}/>
 <Words f={f+2} size={94} y={63} center text="Direct the shot."/>
 <div style={{...box(1195,281,626,622),opacity:a,transform:tx(84*(1-a),0)}}>
 <Panel name="director" crop={[1126,68,393,54]} left={0} top={0} scale={1.59} style={{borderRadius:'22px 22px 0 0',boxShadow:'none'}}/>
 <Panel name="director" crop={[1126,280,393,182]} left={0} top={85} scale={1.59} style={{borderRadius:0,boxShadow:'none'}}/>
 <Panel name="director" crop={[1126,795,393,173]} left={0} top={373} scale={1.59} style={{borderRadius:'0 0 22px 22px',boxShadow:'none'}}>
  <Typing f={f-14} duration={34} words="Turn the jellyfish gold." x={27} y={48} w={304} background="#101113" size={20}/>
 </Panel>
 <Pointer x={375+105*smooth(f,41,65)} y={685-87*ease(f,40,67)} down={r(f,67,78)} alpha={smooth(f,39,46)} scale={.72}/>
 </div>
 <div style={{...box(96+864*p-516*p,307-55*p,1032,580.5),...inset,transform:tx(0,36*(1-a),1+.8605*p),borderRadius:28*(1-p)}}>
 <Movie name="medusa"/>
 </div>
 </AbsoluteFill>
}
function Sea(){return <AbsoluteFill><Movie name="medusa" start={90}/></AbsoluteFill>}
function Whale(){return <AbsoluteFill><OffthreadVideo muted playbackRate={.87} src={staticFile('whale.mp4')} style={box()}/></AbsoluteFill>}
function Desk(){
 const f=useCurrentFrame(),p=smooth(f,32,60),jump=f>=85;
 const name=jump?'sea':'studio',head=jump?784.9:374.8;
 const z=1.035+.228*p,ts=1.035+.49*p;
 const cx=960+(720.49-760)*1.035*(1-p);
 const top=38+(187.875*1.035)*(1-p)+36*p;
 const old=jump?268:30,frame=old+(jump?f-85:f),x=322.59+826.78*frame/480;
 const plateX=(1920-ts*893.78)/2+(720.49-760)*1.035*(1-p),plateY=38+790*1.035*(1-p)+696*p;
 return <AbsoluteFill>
  <OrbitLines f={f} light/>
  <Panel name="studio" crop={[0,0,1520,970]} left={960-760*1.035} top={38} scale={1.035} style={{opacity:1-smooth(f,32,46)}}/>
  <div style={{...box(cx-426.89*z,top,853.78*z,480.25*z),...inset,borderRadius:11+16*p}}>
   {!jump?<Movie name="orbit" start={30}/>:<Sequence from={85}><Movie name="medusa" start={58}/></Sequence>}
  </div>
  <Panel name={name} crop={[273.59,790,893.78,180]} left={plateX} top={plateY} scale={ts} style={{borderRadius:p*24,boxShadow:'0 23px 50px #0005'}}>
   <div style={{...box(head-273.59-7,50,14,116),overflow:'hidden'}}>
    <Img src={staticFile(name+'.png')} style={box(-head-12,-840,1520,970)}/>
   </div>
   <div style={{...box(x-274.59,50,2,111),background:gold}}>
    <div style={{...box(-5,-1,12,12),background:gold,clipPath:'polygon(0 0,100% 0,100% 62%,50% 100%,0 62%)'}}/>
   </div>
  </Panel>
  <Pointer x={905+154*smooth(f,56,84)} y={1037-135*ease(f,52,80)} down={r(f,83,97)} alpha={smooth(f,45,62)*(1-smooth(f,108,133))} scale={.85}/>
 </AbsoluteFill>
}
function Voices(){
 const f=useCurrentFrame(),a=ease(f,0,27);
 return <AbsoluteFill>
 <OrbitLines f={f}/>
 <Words text="Choose your" size={106} f={f} x={117} y={302}/>
 <Words text="voice service." size={106} f={f-4} x={117} y={414} color={gold}/>
 <div style={{...box(121,611,757,124),display:'flex',alignItems:'center',gap:6}}>
 {Array.from({length:72},(_,i)=>{const v=(.5+.5*Math.cos(f*.16+i*.29))*(.45+.38*Math.sin(f*.18+i*1.72));return <div key={i} style={{width:4,height:6+125*v*Math.sin(i/72*Math.PI)*ease(f,0,26),background:gold,borderRadius:4}}/>})}
 </div>
 <Panel name="voice" crop={[476,365,569,418]} left={921} top={203} scale={1.59} style={{opacity:a,transform:tx(0,90*(1-a),.976+f*.00049)}}>
   <div style={{...box(20,68,529,330),borderRadius:10,border:'1px solid #555',background:'#191a1e',padding:8,boxShadow:'0 18px 45px #000a',opacity:ease(f,39,49),transformOrigin:'top',transform:'scaleY('+(0.85+.15*ease(f,39,49))+')'}}>
   {['OpenAI-compatible · local or hosted','ElevenLabs','OpenAI · Speech API','Google Cloud Text-to-Speech','Sarvam · preset or saved voice','Custom HTTP · JSON request'].map((text,i)=>
    <div key={text} style={{height:52,borderRadius:6,paddingLeft:19,display:'flex',alignItems:'center',fontSize:20,fontWeight:550,background:i===Math.min(3,Math.max(0,Math.floor((f-59)/7)))?'#47341d':'transparent'}}>{text}</div>)}
   </div>
   <Pointer x={455+51*smooth(f,15,38)-110*smooth(f,58,88)} y={130-86*ease(f,14,39)+218*smooth(f,56,86)} down={r(f,37,49)} alpha={smooth(f,9,23)} scale={.54}/>
 </Panel>
 </AbsoluteFill>
}
function Formats(){
 const f=useCurrentFrame(),a=smooth(f,19,51),p=smooth(f,115,147);
 const w=1260-126*a, left=960-w/2-a*262,h=w*.5625;
 return <AbsoluteFill>
 <OrbitLines f={f} light/>
 <Words text="Wide." f={f} x={120} y={54} size={100} color={night}/>
 <Words text="Vertical." f={f-21} x={417} y={54} size={100} color="#893504"/>
 <Words text="One timeline." f={f-40} x={793} y={54} size={100} color={night}/>
 <div style={{...box(left,584-h/2,w,h),...inset}}>
 <Movie name="medusa" start={38}/>
 </div>
 <div style={{...box(1354,224,405,720),...inset,opacity:a,transform:tx(283*(1-a),0,.88+.12*a)}}>
 <Movie name="medusa-vertical" start={38}/>
 </div>
 {[[left+w/2,'16:9',1],[1556.5,'9:16',a]].map(([x,text,opacity])=><div key={text} style={{...box(x-100,967,200,58),...align,fontFamily:mono,fontWeight:700,color:'#502306',fontSize:31,opacity}}>{text}</div>)}
 <Cover color="#fff" alpha={.7*p**12}/>
 </AbsoluteFill>
}
function Showcase({name,start,zoom=0}){
 const f=useCurrentFrame();
 return <AbsoluteFill style={{overflow:'hidden'}}>
  <Movie name={name} start={start} style={{transform:tx(0,0,1+zoom*(1-ease(f,0,22)))}}/>
  <Cover alpha={.53*(1-r(f,0,4))}/>
 </AbsoluteFill>
}
const Assembly=()=> <Showcase name="arc" start={55}/>;
const Train=()=> <Showcase name="train" start={21}/>;
const Crane=()=> <Showcase name="ink" start={34}/>;
const Flare=()=> <Showcase name="medusa" start={159} zoom={.35}/>;
const Horizon=()=> <Showcase name="orbit" start={147}/>;
const shots=[[0,Dawn],[135,Optic],[180,Brand],[255,Brief],[360,Crew],[450,Director],[540,Sea],[705,Whale],
 [795,Desk],[930,Voices],[1035,Formats],[1185,Assembly],[1335,Train],[1395,Crane],[1455,Flare],[1500,Horizon],[1560,End]];
export function Film(){
 return <AbsoluteFill style={{background:night,fontFamily:font,color:white,overflow:'hidden'}}>
 {shots.map(([begin,Shot],i)=><Sequence key={begin} from={begin} durationInFrames={(shots[i+1]?.[0]??1680)-begin}><Shot/></Sequence>)}
 </AbsoluteFill>
}
