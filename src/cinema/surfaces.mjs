import * as T from 'three';
// Mount these finishes on the standard lighting model, so the same moving
// sources, environment maps and shadows also light the fine surface detail.
const textures={
 linen:`vec2 warp=sin(fibre.xy*340.+fibre.z*120.);
   float thread=.5+.5*warp.x*warp.y;
   diffuseColor.rgb*=.87+.16*thread;
   roughnessFactor=clamp(roughnessFactor-.12*thread,0.,1.);`,
 brushed:`float cut=fract(sin(floor((fibre.y+.08*fibre.x)*520.)*71.3)*1353.);
   roughnessFactor=.21+.23*cut;
   diffuseColor.rgb*=.90+.12*cut;`,
 rainstone:`vec2 uvStone=fibre.xz*6.;
   float wet=smoothstep(-.9,.6,sin(uvStone.x*1.5+cos(uvStone.y*1.7))+sin(uvStone.y*2.7+cos(uvStone.x)));
   float speckle=fract(452.1*sin(dot(floor(uvStone*47.),vec2(31.6,73.21))));
   diffuseColor.rgb*=mix(.92,.54,wet)+.09*speckle;
   roughnessFactor=mix(.63,.085,wet);`
};
const basic=()=>{};
export function surface(material,name){
 const key=Object.hasOwn(textures,name)?name:'';
 if((material.userData.textile||'')===key)return;
 material.userData.textile=key;
 material.customProgramCacheKey=()=>key;
 material.onBeforeCompile=!key?basic:shader=>{
  shader.vertexShader='varying vec3 fibre;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fibre=position;');
  shader.fragmentShader='varying vec3 fibre;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+textures[key]);
 };
 material.needsUpdate=true;
}

// One fixed cloud of world-space particles. Wind and gravity advance from
// absolute shot time so a seek never needs to warm up a simulation.
export function weatherField(){
 const count=2600,g=new T.BufferGeometry(),start=new Float32Array(count*6),tip=new Float32Array(count*2);
 for(let j=0;j<count;j++){
  for(let k=0;k<3;k++){
   const v=Math.sin(j*367.81+k*87.13)*1371.57;
   start[j*6+k]=start[j*6+k+3]=v-Math.floor(v);
  }
  tip[j*2+1]=1;
 }
 g.setAttribute('position',new T.BufferAttribute(start,3));
 g.setAttribute('tip',new T.BufferAttribute(tip,1));
 const uniforms={clock:{value:0},wind:{value:0},kind:{value:0},tint:{value:new T.Color()}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float clock,wind,kind;
   attribute float tip;
   varying float fade;
   void main(){
    vec3 cell=vec3(18.,10.,18.);
    float rain=1.-step(.5,kind);
    float drift=sin(6.28*position.x+clock*1.3);
    vec3 velocity=vec3(wind,-mix(kind>1.5?.09:1.2,10.,rain)*(.78+.45*position.z),0.);
    vec3 p=cell*position+velocity*clock;
    p.x+=(1.-rain)*drift*.35;
    p=cameraPosition+mod(p-cameraPosition+cell*.5,cell)-cell*.5;
    float d=length(p-cameraPosition);
    fade=smoothstep(.4,1.3,d)*(1.-smoothstep(5.,8.8,d))*(.3+position.x*.55);
    p+=tip*mix(vec3(.005,.027,0.),.024*velocity,rain);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`uniform vec3 tint;varying float fade;
   void main(){gl_FragColor=vec4(tint,fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const field=new T.LineSegments(g,material);field.frustumCulled=false;
 return {field,update(time,kind,density,wind){
  uniforms.clock.value=time;uniforms.wind.value=wind;
  uniforms.kind.value=['rain','snow','dust'].indexOf(kind);
  uniforms.tint.value.set(kind==='rain'?'#90b9d7':kind==='snow'?'#fbfdff':'#ffd9a0');
  g.setDrawRange(0,Math.floor(count*density)*2);
 },dispose(){g.dispose();material.dispose()}};
}
