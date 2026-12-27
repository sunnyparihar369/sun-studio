import React,{useMemo,useLayoutEffect,useEffect,useRef} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useThree,useLoader} from '@react-three/fiber';
import * as T from 'three';
import {useVideoConfig} from 'remotion';
import {BaseScene} from '../types';

type Shot=NonNullable<BaseScene['film']>;
type V=[number,number,number];
const sin=Math.sin,cos=Math.cos;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x));
const rand=(i:number)=>{const x=sin(i*839.31+41.3)*19341.13;return x-Math.floor(x)};
const colors={
 night:['#21395a','#899beb','#ffd68e','#26375c'],
 sunrise:['#a8817d','#a9baff','#ffde99','#d79472'],
 sunset:['#855b73','#b1a4ed','#ffa259','#b44c38'],
 day:['#7fb4ba','#ccf7ff','#fff4c2','#90aead']
};
const palettes:Record<string,string[]>=colors;

// Bake static building and terrain details into one instanced draw call.
function architecture(set:string,light:string){
 const parts:{p:V;s:V;color:string}[]=[];
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>parts.push({p:[x,y,z],s:[w,h,d],color});
 const wood='#813e32',trim='#edb265',dark='#292437',teal='#31767a',wine='#9a3942';
 const day=light==='day';
 const warehouse=set==='warehouse'||set==='workshop';
 const stone=['#746578','#88737b','#a28c86','#897889','#70667c'];
 const garden=set==='garden';
 box(0,-.17,0,42,.25,42,garden?'#306449':'#393346');
 for(let j=-10;j<11;j++)for(let i=-13;i<14;i++){
  const k=320+j*27+i;
  const grass=garden&&Math.abs(i)>3;
  const c=grass?['#2a7759','#518952','#6daa62'][k%3]:stone[Math.floor(rand(k)*5)];
  const x=(i+(j%2)*.5)*.71,z=j*.44;
  box(x,-.044,z,.694,.085,.428,c);
  if(rand(k)>.48)box(x+.16,.001,z-.06,.19,.004,.038,grass?'#96ba69':'#baa092');
 }
 function crate(x:number,z:number,y=0){
  box(x,y+.3,z,.68,.6,.62,'#a05f33');
  for(const u of [-1,1]){
   box(x+u*.29,y+.3,z+.32,.065,.62,.055,trim);
   box(x,y+.3+u*.24,z,.7,.069,.69,'#e49a48');
  }
  for(let j=0;j<4;j++)box(x-.18+j*.12,y+.3,z+.314,.016,.45,.016,'#5f3831');
 }
 function tree(x:number,z:number,h:number){
  box(x,h*.35,z,.25,h*.7,.25,wood);
  for(let j=0;j<26;j++){
   const a=j*2.4,r=rand(j)*.88;
   box(x+sin(a)*r,h*.72+rand(j+29)*1.25,z+cos(a)*r,.54,.53,.58,['#193f45','#48794c','#7f9b42','#31705a'][j%4]);
  }
 }
 function house(x:number,z:number,w:number,h:number,shade:string,near:boolean){
  box(x,h/2,z-1.5,w,h,3,shade);
  for(const u of [-1,1])box(x+u*(w/2-.11),h/2,z,.21,h,.27,dark);
  box(x,h,z-1.4,w+.5,.25,3.6,dark);
  box(x,h+.17,z-.07,w+.4,.12,.4,trim);
  const windowCount=Math.floor(w/1.15);
  for(let i=0;i<windowCount;i++){
   const xx=x+(i-(windowCount-1)/2)*1.1;
   for(let y=1.45;y<h-.55;y+=2.05){
    box(xx,y,z,.96,1.55,.2,dark);
    const glow=day?'#95cbc8':rand(xx+y)<.22?'#487085':'#ffbb5b';
    for(const k of [-1,1])for(const l of [-1,1])box(xx+.208*k,y+.335*l,z+.115,.355,.59,.065,glow);
    box(xx,y-.77,z+.15,1.02,.105,.28,trim);
   }
  }
  if(!near)return;
  if(warehouse){
   box(x,1.48,z+.15,w*.7,2.95,.15,dark);
   for(let j=0;j<14;j++)box(x,.14+j*.2,z+.26,w*.67,.173,.12,j%2?'#4c6572':'#496072');
   for(let i=0;i<4;i++)crate(x-1.65+i*.73,z+.83);
  }else if(set==='market'||set==='street'){
   for(let i=0;i<14;i++){
    const xx=x-w/2+(i+.5)*w/14,cloth=i%2?'#ffe4aa':wine;
    for(let j=0;j<4;j++)box(xx,2.96-j*.13,z+.21+j*.28,w/14+.01,.2,.32,cloth);
    box(xx,2.39,z+1.2,w/14,.31,.11,cloth);
   }
   for(let i=0;i<2;i++)box(x+(i?1:-1)*(w*.46),1.18,z+1.1,.105,2.37,.105,wood);
  }
 }
 for(let j=-5;j<=5;j++){
  house(j*4.6,-7-rand(j)*2,4.5,4+rand(j+10)*6,j%2?'#495079':'#363f65',false);
  if(garden)tree(j*2,-3.2-rand(j)*1.9,2+rand(j)*2);
 }
 if(!garden){
  for(let i=-2;i<=2;i++){
   const away=set==='street'||set==='office';
   house(i*5.5,-3.4-(away?1.4:0),5.4,warehouse?5.2:4.9+rand(i)*2,i===0?(set==='office'?'#4d7481':teal):i%2?'#ac6452':'#484372',true);
  }
 }
 const table=set!=='street'&&!garden;
 if(table){
  box(0,.47,-.4,2.45,.92,.83,wood);
  for(let i=-5;i<=5;i++)box(i*.209,.46,.04,.191,.77,.03,i%2?'#b6653e':'#bf7242');
  box(0,.99,-.4,2.73,.15,1.04,trim);
  box(0,.12,.05,2.53,.09,.08,dark);
  if(set==='office'){
   box(1,1.43,-.6,.64,.62,.2,dark);box(1,1.43,-.483,.55,.51,.04,'#68d6c2');
   for(let i=0;i<4;i++)box(-1,1.1+.065*i,-.5,.52,.055,.41,i%2?'#eedbbb':teal);
  }
 }
 for(const u of [-1,1]){
  const x=3.32*u;
  if(!garden){crate(x,-1.26);crate(x+.72,-1.26);crate(x,-1.26,.64)}
  tree(5.1*u,1.9,2.85);tree(6*u,-2.7,3.4);
  for(let i=0;i<22;i++){
   const xx=x+sin(i)*.52,z=1.7+cos(i)*.45;
   box(xx,.21+rand(i)*.13,z,.27,.38,.29,['#275649','#418350','#9ba738'][i%3]);
   if(i%4===0)box(xx,.57,z,.13,.18,.14,'#fa916b');
  }
  const lx=2.62*u,lz=-.8;
  box(lx,1.38,lz,.1,2.76,.1,dark);
  box(lx,.18,lz,.37,.36,.37,dark);
  for(const j of [-1,1])box(lx,2.75+j*.32,lz,.54,.1,.54,dark);
  box(lx,3.18,lz,.31,.17,.31,trim);
  for(const i of [-1,1])for(const j of [-1,1])box(lx+.19*i,2.75,lz+.19*j,.05,.64,.05,wood);
 }
 if(warehouse)for(let i=0;i<3;i++){crate(-3.7,2.4-i*.74);crate(3.9,2.2-i*.74,.6);crate(3.9,2.2-i*.74)}
 return parts;
}
function SetPieces({set,light}:{set:string;light:string}){
 const pieces=useMemo(()=>architecture(set,light),[set,light]);
 const ref=useRef<T.InstancedMesh>(null);
 useLayoutEffect(()=>{
  const mesh=ref.current!,obj=new T.Object3D();
  pieces.forEach(({p,s,color},i)=>{
   obj.position.set(...p);obj.scale.set(...s);obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,new T.Color(color));
  });
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingSphere();
 },[pieces]);
 return <instancedMesh ref={ref} args={[undefined,undefined,pieces.length]} castShadow receiveShadow><boxGeometry/><meshLambertMaterial/></instancedMesh>;
}

// Draw a small original sprite atlas. Six walking poses, resting and reaching.
function actorSheet(second:boolean){
 const canvas=document.createElement('canvas');canvas.width=32*8;canvas.height=40;
 const pen=canvas.getContext('2d')!;
 for(let k=0;k<8;k++){
  const stride=k<6?Math.round(sin(k*Math.PI/3)*4):0,reach=k===7;
  const bob=k<6&&Math.abs(stride)>2?1:0;
  const rect=(x:number,y:number,w:number,h:number,c:string)=>{pen.fillStyle=c;pen.fillRect(32*k+x,y,w,h)};
  const ink='#201a31',hair=second?'#3c2241':'#362338',skin=second?'#b86e4d':'#d98554',face=second?'#e69a68':'#ffc381',jacket=second?'#bc3b47':'#158e86',rim=second?'#ff8050':'#50d6ad';
  for(const side of [-1,1]){
   const x=13+(side>0?3:-2)+side*stride;
   const y=side*stride<0?2:0;
   rect(x,29,5,10-y,ink);rect(x+1,31,3,5-y,'#424266');
   rect(x,36-y,7,4,ink);rect(x+2,36-y,4,2,'#986048');
  }
  rect(9,19+bob,14,13,ink);rect(10,20+bob,12,10,jacket);rect(19,21+bob,2,9,rim);
  rect(12,19+bob,10,3,'#faba4a');rect(14,21+bob,2,4,'#ffce75');
  const arm=reach?6:Math.max(1,3-stride);
  rect(20,22+bob,arm+4,5,ink);rect(20,23+bob,arm+1,3,rim);rect(21+arm,23+bob,3,3,face);
  rect(7+Math.round(stride*.5),22+bob,6,9,ink);rect(8+Math.round(stride*.5),22+bob,4,6,jacket);rect(9+Math.round(stride*.5),27+bob,3,3,skin);
  rect(7,6+bob,17,12,ink);rect(10,5+bob,12,15,ink);rect(10,8+bob,13,10,skin);rect(13,9+bob,10,9,face);
  rect(15,17+bob,6,2,skin);rect(18,12+bob,2,4,ink);rect(19,12+bob,1,1,'#fff8d7');
  rect(22,13+bob,2,2,skin);rect(21,16+bob,2,1,'#aa5045');
  rect(9,4+bob,14,6,ink);rect(11,3+bob,10,4,ink);rect(8,7+bob,5,10,hair);
  rect(10,5+bob,12,4,hair);rect(13,8+bob,4,4,hair);rect(9,12+bob,3,4,skin);
  if(second){rect(4,10+bob,5,12,ink);rect(5,9+bob,4,10,hair);rect(8,6+bob,15,2,'#ff9954')}
  else{rect(8,3+bob,14,5,'#276598');rect(11,2+bob,8,2,'#68a3c3');rect(10,6+bob,16,2,'#5bb2c2')}
 }
 const tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.NearestFilter;tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.repeat.x=1/8;
 return tex;
}
export function spriteStrip(second:boolean){
 const sheet=actorSheet(second);
 const src=(sheet.image as HTMLCanvasElement).toDataURL();
 sheet.dispose();
 return src;
}
function Actor({second,x,z,time,walking,reach,yaw}:{second:boolean;x:number;z:number;time:number;walking:boolean;reach:boolean;yaw:number}){
 const tex=useMemo(()=>actorSheet(second),[second]);
 useEffect(()=>()=>tex.dispose(),[tex]);
 const k=walking?Math.floor(time*9)%6:reach?7:6;
 useLayoutEffect(()=>{tex.offset.x=k/8},[tex,k]);
 const h=second?2.04:2.18;
 return <group position={[x,0,z]} rotation={[0,yaw,0]}>
  <mesh position={[0,h/2+.012*sin(time*4),0]} scale={[second?-1:1,1,1]} castShadow receiveShadow>
   <planeGeometry args={[h*.8,h]}/><meshLambertMaterial map={tex} alphaTest={.5} side={T.DoubleSide}/>
  </mesh>
  <mesh position={[0,.014,0]} rotation={[-Math.PI/2,0,0]} scale={[.36,.15,1]}><circleGeometry args={[1,12]}/><meshBasicMaterial transparent opacity={.38} color="#251834"/></mesh>
 </group>
}
function Prop({src,pos,yaw,size}:{src:string;pos:V;yaw:number;size:number}){
 const map=useLoader(T.TextureLoader,src);
 map.colorSpace=T.SRGBColorSpace;map.magFilter=T.NearestFilter;
 return <mesh position={pos} rotation={[0,yaw,0]} castShadow receiveShadow><planeGeometry args={[size,size]}/><meshLambertMaterial map={map} emissiveMap={map} emissive="#777777" alphaTest={.36} side={T.DoubleSide}/></mesh>
}
function glowMap(){
 const c=document.createElement('canvas');c.width=c.height=64;
 const g=c.getContext('2d')!,r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,'#fff');r.addColorStop(.2,'#ffffff88');r.addColorStop(.55,'#ffffff21');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,64,64);
 return new T.CanvasTexture(c);
}
function Camera({pos,target,fov}:{pos:V;target:V;fov:number}){
 const camera=useThree(state=>state.camera) as T.PerspectiveCamera;
 useLayoutEffect(()=>{camera.position.set(...pos);camera.lookAt(...target);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()},[camera,...pos,...target,fov]);
 return null;
}
function Stage({shot,art,t,time,vertical}:{shot:Shot;art:string;t:number;time:number;vertical:boolean}){
 const {camera,light,action,set}=shot;
 const [sky,fill,sun]=palettes[light]||colors.night;
 const glow=useMemo(glowMap,[]);
 useEffect(()=>()=>glow.dispose(),[glow]);
 const p=ease(t),side=shot.number%2?1:-1;
 const aerial=camera==='overhead',close=camera==='close';
 const yaw=side*(camera==='orbit'?-.65+p*1.25:camera==='track'?.04:.34-.19*p);
 const dist=(camera==='wide'?11:close?4.2:aerial?5.2:8.3)-(camera==='dolly'?p*2.55:p*.78);
 const rise=aerial?10.5:close?2.65:camera==='wide'?7.7-p*1.8:5.18-p*1.25;
 const travel=action==='depart'?ease((t-.34)/.63):1-ease(t/.52);
 const walk=action==='deliver'||action==='depart';
 const left=-(walk?1.19+travel*3.4:1.18),z=walk?.8+travel*.55:.77;
 const show=ease((t-.18)/.48),arc=sin(show*Math.PI);
 const handed=action==='trade';
 const px=handed?(show-.5)*1.56:walk?left+.6+show*.49:0;
 const py=action==='lift'?1.25+show*1.32:action==='inspect'?1.58+.38*arc:action==='reveal'?1.24+.65*show:1.12+arc*.08;
 const focus=camera==='track'?left*.64:close?px*.7:0;
 const pos:V=[focus+sin(yaw)*dist,rise,cos(yaw)*dist+.5];
 const lightPower=light==='day'?3:13;
 return <>
  <Camera pos={pos} target={[focus,close?py:1.15,.28]} fov={vertical?62:34}/>
  <color attach="background" args={[sky]}/><fog attach="fog" args={[sky,dist+1,dist+14]}/>
  <hemisphereLight args={[fill,'#ffc896',light==='night'?1.12:1.64]}/>
  <directionalLight color={sun} position={[-4+2*p,7,4]} intensity={light==='night'?1.25:2.35} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-normalBias={.025}/>
  <SetPieces set={set} light={light}/>
  {[-1,1].map(u=><group key={u} position={[u*2.62,2.75,-.8]}>
   <mesh><boxGeometry args={[.37,.56,.37]}/><meshBasicMaterial color="#ffe5a7"/></mesh>
   <pointLight color="#ff9644" intensity={lightPower*(1+.07*sin(time*6+u))} distance={6.5} decay={1.65}/>
   <sprite scale={[2.8,2.8,1]} position={[0,0,.32]}><spriteMaterial map={glow} blending={T.AdditiveBlending} color="#ff9c38" opacity={light==='day'?.32:.88} depthWrite={false}/></sprite>
  </group>)}
  <Actor second={false} x={left} z={z} time={time} walking={walk&&travel>.02&&travel<.99} reach={t>.28&&t<.74} yaw={yaw}/>
  <Actor second x={1.21+(handed?.34*(1-show):0)} z={.48} time={time+.3} walking={handed&&arc>.35} reach={t>.43} yaw={yaw}/>
  <Prop src={art} pos={[px,py+.035*sin(time*4),.99]} yaw={yaw+.21*sin(time*2)} size={(close?1.45:1.06)*(action==='reveal'?.32+.75*show:1)}/>
  {handed&&[0,1,2].map(i=>{const f=ease((t-.45-i*.07)/.31);return <mesh key={i} position={[.85-1.7*f,1.3+.94*sin(f*Math.PI),1.35]} rotation={[Math.PI/2,0,f*7]} scale={sin(f*Math.PI)*.116}><cylinderGeometry args={[1,1,.22,12]}/><meshStandardMaterial color="#ffbc27" emissive="#6b3700"/></mesh>})}
  {Array.from({length:32},(_,i)=><sprite key={i} position={[(rand(i)-.5)*9+.23*sin(time+i),(rand(i+51)*4+time*.22)%4,rand(i+80)*6-2]} scale={.024+.02*rand(i+22)}><spriteMaterial map={glow} color="#ffea98" transparent opacity={.45+.4*sin(i+time*2)} depthWrite={false}/></sprite>)}
 </>;
}
export function PixelSet({scene,time,t,vertical}:{scene:BaseScene;time:number;t:number;vertical:boolean}){
 const {width,height}=useVideoConfig();
 const w=vertical?1080:1920,h=vertical?1920:1080;
 return <div style={{position:'absolute',inset:0,overflow:'hidden'}}>
  <div style={{width,height,transformOrigin:'top left',transform:'scale('+w/width+','+h/height+')'}}>
   <ThreeCanvas width={width} height={height} dpr={1} shadows gl={{antialias:false,alpha:false,preserveDrawingBuffer:true}} camera={{near:.1,far:70}}>
    <Stage shot={scene.film!} art={scene.art!.image} t={t} time={time} vertical={vertical}/>
   </ThreeCanvas>
  </div>
  <div style={{position:'absolute',inset:0,backdropFilter:'blur(7px)',maskImage:'linear-gradient(black,transparent 27%,transparent 76%,black)'}}/>
  <div style={{position:'absolute',inset:0,background:'radial-gradient(ellipse at center,transparent 47%,rgba(10,5,30,.46) 104%)'}}/>
 </div>;
}
