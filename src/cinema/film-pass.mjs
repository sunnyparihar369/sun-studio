import * as T from 'three';
import {samples,sampleCount} from './sampling.mjs';

const vertexShader=`
 varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
// Integrate a spotlight along the visible portion of each view ray. The scene
// depth clips it at the first solid surface. Keep light in linear space.
const integrate=`
 varying vec2 coord;
 uniform sampler2D picture,zBuffer;
 uniform vec3 eye,origin,axis,lightColor;
 uniform float weight,cone,mist;
 uniform mat4 unproject;
 void main(){
  vec3 rgb=texture2D(picture,coord).rgb;
  if(mist>0.){
   float d=texture2D(zBuffer,coord).x;
   vec4 point=unproject*vec4(coord*2.-1.,d*2.-1.,1.);
   vec3 path=point.xyz/point.w-eye;
   float lengthRay=max(.001,length(path));
   vec3 ray=path/lengthRay;
   float mid=dot(origin-eye,ray);
   float start=max(0.,mid-9.);
   float stepSize=max(0.,min(lengthRay,mid+9.)-start)/24.;
   float energy=0.;
   float offset=fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984)));
   for(int i=0;i<24;i++){
    float s=start+(float(i)+offset)*stepSize;
    vec3 q=eye+ray*s-origin;
    float r2=dot(q,q)+.00001;
    float a=dot(axis,q)*inversesqrt(r2);
    float intensity=smoothstep(cone,mix(cone,1.,.45),a);
    energy+=intensity*exp(-.06*s)/(1.+r2);
   }
   rgb+=lightColor*(mist*stepSize*energy);
  }
  gl_FragColor=vec4(clamp(rgb,0.,100.)*weight,weight);
 }
`;
const grade=`
 varying vec2 coord;
 uniform sampler2D total;
 uniform vec2 px;
 uniform float exposure,warmth,bloom,grain,contrast,tick;
 void main(){
  vec3 rgb=texture2D(total,coord).rgb;
  if(bloom>0.){
   vec3 glare=vec3(0.);
   for(int i=0;i<16;i++){
    float a=2.4*float(i);
    vec2 p=vec2(cos(a),sin(a))*px*(1.+float(i)*.72);
    vec3 c=texture2D(total,coord+p).rgb;
    glare+=min(vec3(5.),max(vec3(0.),c-vec3(.82)));
   }
   rgb+=glare*(bloom/16.);
  }
  rgb*=exposure*vec3(1.+.17*warmth,1.+.025*warmth,1.-.15*warmth);
  rgb=.18*pow(max(rgb/.18,vec3(0.)),vec3(contrast));
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy+tick,vec2(.06711056,.00583715))))-.5;
  gl_FragColor.rgb+=grain*noise;
 }
`;
function uniforms(values){
 return Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
}
export function makeFilmPass(renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('This shot needs floating point WebGL. Use Live quality without film or beam.');
 const raw=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)});
 const sum=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
 const parts=uniforms({picture:raw.texture,zBuffer:raw.depthTexture,eye:new T.Vector3(),origin:new T.Vector3(),axis:new T.Vector3(),
  lightColor:new T.Color(),unproject:new T.Matrix4(),weight:1,cone:0,mist:0});
 const finish=uniforms({total:sum.texture,px:new T.Vector2(),tick:0,warmth:0,bloom:0,grain:0,exposure:1,contrast:1});
 const shader=(fragmentShader,values,options={})=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:values,
  depthTest:false,depthWrite:false,...options});
 const accumulate=shader(integrate,parts,{transparent:true,toneMapped:false,blending:T.CustomBlending,
  blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation});
 const develop=shader(grade,finish);
 const basePosition=new T.Vector3(),baseProjection=new T.Matrix4();
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),accumulate),view=new T.OrthographicCamera(-1,1,1,-1,0,1);
 quad.frustumCulled=false;
 function draw(stage,scene,camera,track,i,time,fps,mode,cuts,cues,bg){
  const {width:w,height:h}=renderer.domElement;
  raw.setSize(w,h);sum.setSize(w,h);
  const previous=renderer.getRenderTarget(),auto=renderer.autoClear,clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  const film=track[i].find(r=>r[0]==='film')?.[1]||{};
  const count=sampleCount(mode);
  try{
   renderer.setRenderTarget(sum);renderer.setClearColor(0,0);renderer.clear();
   parts.weight.value=1/count;
   let previousOps,previousTime;
   const clocked=track[i].some(row=>row[0]==='actor'||row[0]==='weather');
   for(const s of samples(track,i,time,fps,mode,cuts)){
    renderer.autoClear=true;
    // The lens jitter still runs on every sample. Reuse transforms only
    // if both geometry and any time-dependent poses are unchanged.
    if(previousOps===s.ops&&(!clocked||previousTime===s.time)){
     camera.position.copy(basePosition);camera.projectionMatrix.copy(baseProjection);
    }else{
     stage.update(scene,camera,s.ops,s.time,cues,bg);
     basePosition.copy(camera.position);baseProjection.copy(camera.projectionMatrix);
     previousOps=s.ops;previousTime=s.time;
    }
    const beam=s.ops.find(r=>r[0]==='beam');
    parts.mist.value=beam?beam[10]*beam[8]*.025:0;
    if(beam){
     parts.origin.value.fromArray(beam,1);
     parts.axis.value.fromArray(beam,4).sub(parts.origin.value).normalize();
     parts.lightColor.value.set(beam[7]);parts.cone.value=Math.cos(beam[9]);
    }
    const lens=s.ops.find(r=>r[0]==='film')?.[1]||{};
    const dx=s.x*(lens.aperture||0),dy=s.y*(lens.aperture||0);
    const target=s.ops.find(r=>r[0]==='camera');
    const focus=lens.focus??Math.hypot(target[1]-target[4],target[2]-target[5],target[3]-target[6]);
    camera.translateX(dx);camera.translateY(dy);camera.updateMatrixWorld();
    const m=camera.projectionMatrix.elements;
    m[8]+=2*s.u/w-m[0]*dx/Math.max(.05,focus);
    m[9]+=2*s.v/h-m[5]*dy/Math.max(.05,focus);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    parts.eye.value.copy(camera.position);
    parts.unproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    renderer.setRenderTarget(raw);
    renderer.render(scene,camera);
    renderer.autoClear=false;renderer.setRenderTarget(sum);
    quad.material=accumulate;renderer.render(quad,view);
   }
   finish.px.value.set(1/w,1/h);finish.tick.value=i;
   for(const k of ['warmth','exposure','contrast','bloom','grain'])finish[k].value=film[k]??(['contrast','exposure'].includes(k)?1:0);
   renderer.setRenderTarget(previous);
   quad.material=develop;renderer.render(quad,view);
  }finally{
   renderer.setRenderTarget(previous);renderer.autoClear=auto;renderer.setClearColor(clear,alpha);
  }
 }
 return {draw,dispose(){quad.geometry.dispose();develop.dispose();accumulate.dispose();sum.dispose();raw.dispose()}};
}
