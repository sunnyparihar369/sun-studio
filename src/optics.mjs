// Original Sun Studio 55 mm prime. Every part is generated locally. The worker only
// supplies bounded joint positions and light controls, never shader source.
import * as T from 'three';

const tau=2*Math.PI;
const vertex=`
 varying vec3 N,P,L;
 varying vec2 U;
 void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   P=p.xyz; L=position; N=normalMatrix*normal; U=uv;
   gl_Position=projectionMatrix*p;
 }`;
// Analytic softboxes in camera space. The width of their reflection varies
// with the surface finish. All values in this rig are in display space.
const lights=`
 varying vec3 N,P,L;
 varying vec2 U;
 uniform float key, spill;
 float sat(float x){return clamp(x,0.,1.);}
 float sq(float x){return x*x;}
 float noise(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
 }
 float lobe(vec3 ray,vec3 light,float width){
  vec3 d=ray-normalize(light); return exp2(-dot(d,d)/(width*width));
 }
 float strip(vec3 r,vec3 axis,vec3 along,vec2 size,float blur){
  vec3 f=normalize(axis),x=normalize(cross(along,f)),y=cross(f,x);
  vec2 distance=abs(vec2(dot(x,r),dot(y,r)))-size;
  return smoothstep(.01,.32,dot(f,r))*(1.-smoothstep(-blur,blur,max(distance.x,distance.y)));
 }
 vec3 compress(vec3 color){return 1.-exp(-max(vec3(0.),color));}
`;
const metal=lights+`
 uniform vec3 base;
 uniform float polish, ink, brushed;
 uniform sampler2D marks;
 void main(){
  vec3 n=normalize(N),v=normalize(-P);
  if(dot(n,v)<0.)n=-n;
  vec3 r=reflect(-v,n);
  float nv=sat(dot(n,v)), fresnel=pow(1.-nv,3.);
  float rough=mix(.36,.035,polish);
  vec3 top=vec3(.81,1.,.68),cool=vec3(.58,.79,1.),warm=vec3(1.,.54,.31);
  float diffuse=.25+.52*sat(dot(n,normalize(vec3(-.58,.84,.6))))+.16*sat(-n.x);
  vec3 c=base*diffuse;
  float fill=lobe(r,vec3(-.48,.95,.48),.58);
  float box=strip(r,vec3(-.72+key*.52,1.,.23),vec3(.98,.28,.01),vec2(.21,.77),rough);
  float edge=strip(r,vec3(-.82,.24,-.96),vec3(.12,1.,0.),vec2(.14,.62),rough);
  float kick=strip(r,vec3(.79,-.23,-.79),vec3(-.05,1.,0.),vec2(.062,.77),rough);
  float track=strip(r,vec3(key*1.38-.13,.24,1.),vec3(.18,1.,0.),vec2(.038,.69),rough);
  float low=lobe(r,vec3(-.06,-.78,-.12),.33);
  float hot=strip(r,vec3(1.,.35,.32-key*.48),vec3(.26,1.,0.),vec2(.15,.65),rough);
  vec3 env=vec3(.88,.94,1.)*(.34*fill+.92*box+.27*track)+
    cool*(edge*1.36+.23*low)+mix(vec3(.84,.96,1.),warm,.12+.8*spill)*(1.53*kick+.38*hot);
  float grain=noise(gl_FragCoord.xy)-.5;
  float brush=brushed*(noise(vec2(floor(U.y*450.),3.))-.5)*.12;
  c+=env*(.068+polish*.6+fresnel*.85)*(1.+grain*.044+brush);
  c+=fresnel*vec3(.36,.48,.62)*(.5+.5*n.y)*(.34+.85*spill);
  c+=spill*pow(1.-nv,6.)*vec3(.56,.38,.24);
  vec3 emulsion=texture2D(marks,U).rgb;
  float coverage=max(max(emulsion.r,emulsion.g),emulsion.b)*ink;
  c=mix(compress(c),emulsion*(.7+.29*sat(n.y*.64+.51)+.2*fill),coverage);
  c+=grain*(.018+.014*brushed);
  gl_FragColor=vec4(c,1.);
 }`;
const glass=lights+`
 uniform float depth, strength;
 void main(){
  vec3 n=normalize(N),v=normalize(-P);if(dot(v,n)<0.)n=-n;
  vec3 r=reflect(-v,n);
  float f=1.-sat(dot(n,v));
  vec3 cold=vec3(.06,.71,1.),violet=vec3(.42,.14,1.),fire=vec3(1.,.29,.03);
  vec3 tint=mix(cold,violet,.5+.5*sin(depth*2.1+6.*f));
  // Paired highlights from the coating, secondary reflections and edge wash.
  vec3 primary=vec3(key*.61-.39,.47+depth*.037,.86);
  float b=strip(r,primary,vec3(1.,.35,0.),vec2(.063,.33),.018);
  float s=strip(r,primary+vec3(.018,.142,0.),vec3(1.,.35,0.),vec2(.012,.3),.007);
  vec3 c=tint*(.008+.086*lobe(r,primary,.47)+b*.23+s*.17);
  vec3 ghost=vec3(.35+.27*key,.29-.115*depth,1.);
  float spot=length(r-normalize(ghost));
  c+=mix(vec3(.05,.92,.66),vec3(.86,.3,.01),sat(depth*.4))*
    (.21*(1.-smoothstep(.037,.047,spot))+.09*exp(-9.*spot));
  c+=vec3(.86,.97,1.)*(.052*b+.64*lobe(r,primary+vec3(.17,.078,0.),.039));
  c+=mix(violet,fire,.5+.5*cos(depth*1.93))*(.39*lobe(r,vec3(.51,-.42,.99)+vec3(key*.25,0.,0.),.095)
    +.058*strip(r,vec3(.57,.065,.63),vec3(-.19,1.,0.),vec2(.068,.52),.07));
  c+=tint*(.31*pow(f,.84)+.48*pow(f,3.))*(.54+spill);
  c+=vec3(.54,.79,1.)*strip(r,vec3(-.98,-.47,-.29),vec3(.35,1.,.01),vec2(.12,.83),.15);
  gl_FragColor=vec4(c*strength,1.);
 }`;

function lettering(face){
 // Only glyphs and calibration marks. The ridges, glass, housing and blades
 // are meshes and remain three-dimensional at every viewing angle.
 const canvas=document.createElement('canvas'),rim=face==='front';
 canvas.width=rim?2048:4096;canvas.height=rim?2048:224;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffff';
 if(rim){
  ctx.translate(1024,1024);
  const arc=(text,angle,spacing,size,color='#ffffff')=>{
   ctx.fillStyle=color;ctx.font='600 '+size+'px Arial, sans-serif';
   [...text].forEach((c,i)=>{
    ctx.save();ctx.rotate(angle+(i-(text.length-1)/2)*spacing);
    ctx.fillText(c,0,-915);ctx.restore();
   });
  };
  arc('SUN   OPTICS',0,.066,63);
  arc('ARC    55   /   1:1.4',Math.PI,.061,57);
  arc('Ø 82',Math.PI/2,.067,52);
  arc('S  /  01',-Math.PI/2,.054,52,'#ff6119');
  for(let i=0;i<4;i++){
   ctx.rotate(Math.PI/2);ctx.fillStyle='#ff5814';
   ctx.fillRect(630,-659,35,35);
  }
 }else{
  const focus=face==='focus',scale=face==='stop';
  // Texture X increases clockwise around +Z. Origin is on the back seam.
  for(let i=0;i<2;i++){
   const x=1024+i*2048;
   if(focus||scale){
    const values=focus?['0.4','0.5','0.6','0.8','1','1.5','2','3','5','10','∞']:['16','11','8','5.6','4','2.8','2','1.4'];
    const step=focus?180:224;
    for(let j=0;j<values.length;j++){
     const cx=x+(j-(values.length-1)/2)*step;
     ctx.font='bold '+(focus?75:81)+'px Arial, sans-serif';
     ctx.fillStyle=(!focus&&j===7)?'#ff601a':'white';
     ctx.fillText(values[j],cx,focus?77:134);
     ctx.fillRect(cx-3,focus?146:12,6,64);
     if(j===values.length-1)continue;
     for(let k=1;k<10;k++){
      const length=k===5?38:19;
      ctx.fillRect(cx+k*step/10-1.5,focus?210-length:12,3,length);
     }
    }
   }else{
    for(let q=-1;q<=0;q++){
     const u=x+q*1024;
     ctx.fillStyle='#ff5310';ctx.fillRect(u-5,7,10,211);
    }
    for(let q=-1;q<=0;q++){
     const u=x+q*512;
     ctx.fillStyle='white';
     if(!q){
      ctx.font='bold 85px Arial, sans-serif';ctx.fillText('55',u+216,115);
      ctx.font='bold 42px Arial, sans-serif';ctx.fillText('mm',u+314,129);
      ctx.fillRect(u+97,63,4,88);
     }else{
      ctx.fillStyle='#bdc3ca';ctx.font='bold 34px Arial, sans-serif';
      ctx.fillText('S /  055  –  014',u+254,105);ctx.fillRect(u+152,147,204,3);
     }
    }
   }
  }
 }
 const tex=new T.CanvasTexture(canvas);
 tex.wrapS=T.RepeatWrapping;tex.anisotropy=4;return tex;
}

// Turned annular profiles. Separate strips keep a real hard edge at each
// transition between a sleeve and a machined chamfer.
function turn(profile,uvMode='wall',segments=192){
 const pos=[],norm=[],uv=[],index=[];
 const min=Math.min(...profile.map(p=>p[1])),span=Math.max(.0001,...profile.map(p=>p[1]-min));
 for(let j=1;j<profile.length;j++){
  const [r0,z0]=profile[j-1],[r1,z1]=profile[j];
  const dz=z1-z0,dr=r1-r0,len=Math.hypot(dr,dz);
  if(!len)continue;
  for(let i=0;i<=segments;i++){
   const a=i*tau/segments,x=Math.sin(a),y=Math.cos(a),k=pos.length/3;
   for(const [r,z] of [profile[j-1],profile[j]]){
    pos.push(x*r,y*r,z);
    norm.push(x*dz/len,y*dz/len,-dr/len);
    if(uvMode==='front')uv.push(.5+x*r/2,.5+y*r/2);
    else uv.push(1-i/segments+.25,(z-min)/span);
   }
   if(i)index.push(k-2,k-1,k,k-1,k+1,k);
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,data,n] of [['position',pos,3],['normal',norm,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
 g.setIndex(index);
 return g;
}

function cyclorama(key,spill){
 const obj=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthWrite:false,depthTest:false,uniforms:{key,spill},
  vertexShader:`varying vec2 loc; void main(){loc=position.xy;gl_Position=vec4(position.xy,.999,1.);}`,
  fragmentShader:lights+`
   varying vec2 loc;
   void main(){
    vec2 u=loc-vec2(.1+.28*key,.13);
    float l=exp(-1.76*dot(u,u));
    float k=exp(-2.1*dot(loc-vec2(-.66,.96),loc-vec2(-.66,.96)));
    vec3 c=vec3(.012,.016,.025)+vec3(.105,.156,.21)*l+vec3(.12,.19,.25)*k;
    vec3 c2=vec3(.072,.033,.028)+vec3(1.06,.54,.21)*l+vec3(.39,.105,.02)*k;
    c=mix(c,c2,spill);
    gl_FragColor=vec4(c+(noise(gl_FragCoord.xy)-.5)*.018,1.);
   }`
 }));
 obj.frustumCulled=false;obj.renderOrder=-1000;return obj;
}

export function makeOptics(){
 const root=new T.Group(),key={value:0},spill={value:0};
 const textures=new Map(),materials=new Map(),shapes=new Set();
 const background=cyclorama(key,spill);
 function alloy(color,polish,face='',brushed=0){
  const id=[color,polish,face,brushed].join(':');
  if(materials.has(id))return materials.get(id);
  if(face&&!textures.has(face))textures.set(face,lettering(face));
  const base=new T.Color(color).convertLinearToSRGB();
  const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:metal,side:T.DoubleSide,
   uniforms:{base:{value:base},polish:{value:polish},ink:{value:face?1:0},brushed:{value:brushed},
    marks:{value:textures.get(face)??null},key,spill}});
  materials.set(id,m);return m;
 }
 function add(parent,geo,mat){
  shapes.add(geo);const mesh=new T.Mesh(geo,mat);parent.add(mesh);return mesh;
 }
 const black=alloy('#191c23',.13),satin=alloy('#262a31',.29,'',1),flock=alloy('#070812',.016),
  brass=alloy('#ed520a',.43),chrome=alloy('#64686c',.92,'',1),edge=alloy('#353c46',.64);
 function tube(parent,r,inner,z0,z1,mat,b=.008){
  b=Math.min(b,(z1-z0)*.35,(r-inner)*.3);
  return add(parent,turn([[r-b,z0],[r,z0+b],[r,z1-b],[r-b,z1],[inner+b,z1],[inner,z1-b],[inner,z0+b],[inner+b,z0],[r-b,z0]]),mat);
 }
 const groups=[];
 function section(pos,twist=0){
  const g=new T.Group();root.add(g);groups.push({g,pos,twist});return g;
 }
 function ribs(parent,count,radius,width,z0,z1,material){
  const geom=new T.BoxGeometry(width,.04,z1-z0);
  // Bake the drive teeth into one geometry to avoid hundreds of draw calls.
  const p=[],n=[],uv=[],v=new T.Vector3(),mat=new T.Matrix4();
  const data=geom.toNonIndexed();geom.dispose();
  for(let i=0;i<count;i++){
   const a=tau*i/count;
   mat.makeRotationZ(a);mat.setPosition(-Math.sin(a)*radius,Math.cos(a)*radius,(z0+z1)/2);
   for(let k=0;k<data.attributes.position.count;k++){
    v.fromBufferAttribute(data.attributes.position,k).applyMatrix4(mat);p.push(...v.toArray());
    v.fromBufferAttribute(data.attributes.normal,k).transformDirection(mat);n.push(...v.toArray());uv.push(0,0);
   }
  }
  const out=new T.BufferGeometry();
  out.setAttribute('normal',new T.Float32BufferAttribute(n,3));out.setAttribute('position',new T.Float32BufferAttribute(p,3));
  out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));data.dispose();
  add(parent,out,material);
 }
 function optic(parent,z,r,curve,id){
  const profile=[];
  for(let j=0;j<=25;j++){
   const u=1-j/25;
   profile.push([r*u,z+curve*(1-u*u)]);
  }
  const geo=turn(profile,'wall',128);
  const {position,normal}=geo.attributes;
  // The glass is a paraboloid. Use its continuous derivative so highlights
  // track smoothly even when a macro shot fills the frame.
  const slope=2*curve/(r*r);
  for(let i=0;i<position.count;i++){
   const x=position.getX(i)*slope,y=position.getY(i)*slope,len=Math.hypot(x,y,1);
   normal.setXYZ(i,x/len,y/len,1/len);
  }
  const coat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:glass,transparent:true,
   depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,
   uniforms:{depth:{value:id},strength:{value:id===0?.95:.46},key,spill}});
  materials.set('glass'+id,coat);
  add(parent,geo,coat);
 }
 const mount=section(-3.1,-.52);
 tube(mount,.765,.525,-1.325,-1.055,chrome);
 tube(mount,.842,.6,-1.12,-1.065,edge);
 tube(mount,.821,.66,-1.284,-1.213,chrome);
 tube(mount,.584,.415,-1.344,-1.07,black);
 ribs(mount,12,.764,.041,-1.204,-1.127,black);
 const stops=section(-2,-.66);
 tube(stops,.858,.632,-1.055,-.533,black,.021);
 tube(stops,.891,.842,-1.033,-1.006,chrome);
 tube(stops,.91,.849,-.998,-.814,black);
 ribs(stops,104,.916,.036,-.988,-.822,satin);
 tube(stops,.928,.9,-.816,-.8,edge);
 tube(stops,.918,.85,-.794,-.553,alloy('#18191c',.14,'stop'));
 const rear=section(-2.55);
 tube(rear,.604,.508,-1.047,-.86,edge);
 optic(rear,-1.023,.534,.124,4);
 const body=section(-.65);
 tube(body,.89,.687,-.533,-.167,black);
 tube(body,.925,.86,-.53,-.512,edge);
 tube(body,.924,.885,-.504,-.207,alloy('#242731',.17,'body',1));
 tube(body,.922,.85,-.197,-.162,brass);
 tube(body,.938,.883,-.16,-.139,chrome);
 const internal=section(-1.39);
 tube(internal,.668,.584,-.536,-.411,satin);
 tube(internal,.673,.619,-.451,-.437,chrome);
 optic(internal,-.48,.604,.162,3);
 const iris=section(0);
 tube(iris,.651,.546,-.121,.043,edge);
 tube(iris,.66,.612,-.04,-.017,brass);
 const bladeGeo=new T.BufferGeometry();
 const bladeMat=new T.ShaderMaterial({vertexShader:vertex,side:T.DoubleSide,uniforms:{key,spill},
  fragmentShader:lights+`
   void main(){
    float a=U.x, r=U.y;
    float light=sat(.51+dot(normalize(L.xy),normalize(vec2(-.47+key*.33,.87)))*.52);
    float occlusion=smoothstep(.0,.16,a);
    float boundary=1.-smoothstep(0.,.038,1.-a);
    float bevel=1.-smoothstep(.0,.036,r);
    float lathe=sin(length(L.xy)*1470.)*.006;
    float leaf=(.088+.19*light+.085*a)*(.44+.56*occlusion)*(1.-.64*r*r);
    gl_FragColor=vec4(vec3(.84,.9,.97)*(leaf+.21*boundary*light+.27*bevel+lathe+.026*(noise(gl_FragCoord.xy)-.5)),1.);
   }`});
 materials.set('blades',bladeMat);
 const bladePos=new T.BufferAttribute(new Float32Array(11*3*6*10),3);
 bladeGeo.setAttribute('position',bladePos);
 const bladeNorm=new Float32Array(bladePos.count*3),bladeUV=new Float32Array(bladePos.count*2);
 for(let i=0;i<bladePos.count;i++){
  bladeNorm[i*3+2]=1;bladeNorm[i*3]=(i%60)/60*.14-.07;bladeNorm[i*3+1]=-.06;
 }
 bladeGeo.setAttribute('normal',new T.BufferAttribute(bladeNorm,3));
 bladeGeo.setAttribute('uv',new T.BufferAttribute(bladeUV,2));
 const plate=add(iris,bladeGeo,bladeMat);plate.frustumCulled=false;
 function stopDown(value){
  const rad=.076+.441*value,gap=.0025,step=tau/11;
  let idx=0;
  for(let i=0;i<11;i++){
   const point=(side,k)=>{
    const q=k/10,angle=step*(i+side)+q*(.55-.25*value)+.32*value+(side?-gap:gap);
    const r=rad+q*(.59-rad);
    bladeGeo.attributes.uv.setXY(idx,side,q);
    bladePos.setXYZ(idx++,Math.sin(angle)*r,Math.cos(angle)*r,-.013);
   };
   for(let k=0;k<10;k++){
    point(0,k);point(1,k);point(1,k+1);point(1,k+1);point(0,k+1);point(0,k);
   }
  }
  bladePos.needsUpdate=bladeGeo.attributes.uv.needsUpdate=true;
 }
 const focus=section(.83,.39);
 tube(focus,.941,.716,-.137,.514,black);
 tube(focus,.962,.925,-.132,.142,alloy('#1e2025',.16,'focus'));
 tube(focus,.984,.91,.148,.173,edge);
 tube(focus,.978,.914,.18,.482,black);
 ribs(focus,144,.985,.026,.189,.474,satin);
 tube(focus,1.001,.945,.483,.511,edge);
 const core=section(1.51);
 tube(core,.7,.635,.308,.472,satin);
 tube(core,.707,.681,.399,.411,chrome);
 optic(core,.393,.66,.157,2);
 const front=section(2.02,-.24);
 tube(front,.967,.749,.512,.784,satin);
 tube(front,.984,.92,.546,.582,brass);
 tube(front,.976,.931,.596,.617,edge);
 for(let j=0;j<6;j++)tube(front,.977,.95,.631+j*.021,.645+j*.021,black,.004);
 tube(front,.988,.87,.761,.792,edge);
 const bezel=section(3.26,.46);
 tube(bezel,1.01,.827,.793,1.157,black,.022);
 tube(bezel,1.025,.985,.813,.864,edge);
 tube(bezel,1.029,.993,.866,.888,chrome);
 tube(bezel,1.035,.979,.899,1.119,black);
 ribs(bezel,208,1.019,.011,.914,1.107,satin);
 tube(bezel,1.034,.958,1.12,1.163,edge);
 tube(bezel,1.033,1.004,1.161,1.18,chrome);
 add(bezel,turn([[1.008,1.168],[.826,1.168],[.816,1.15]],'front'),alloy('#14171e',.13,'front'));
 const crown=section(2.65);
 tube(crown,.81,.746,.81,1.067,flock);
 for(let j=0;j<6;j++)tube(crown,.801,.724+j*.005,.963+j*.024,.98+j*.024,j===5?edge:black,.004);
 tube(crown,.789,.75,1.098,1.111,brass,.003);
 optic(crown,.942,.745,.2,0);
 optic(crown,.828,.739,.124,1);
 // Flocked rear chamber, seen through the aperture in the axial shots.
 add(mount,turn([[.526,-1.305],[0,-1.315]]),flock);
 return {root,background,
  pose([travel,hole,open,sweep,amber]){
   key.value=sweep;spill.value=amber;
   for(const {g,pos,twist} of groups){
    const amount=open-.072*Math.sin(open*Math.PI)*Math.cos(pos*1.8);
    g.position.z=pos*amount;
    g.rotation.z=twist*amount;
   }
   focus.rotation.z-=travel*1.34;
   core.position.z+=.1*travel;
   stops.rotation.z+=.81*hole;
   stopDown(hole);
  },
  dispose(){
   for(const res of [...shapes,...textures.values(),...materials.values(),background.geometry,background.material])res.dispose();
  }};
}
