// Frame-cued mechanical foley for the ARC 55 demonstration. No audio assets.
export function mechanics(duration){
 const rate=48000,n=Math.round(rate*duration),mix=[new Float32Array(n),new Float32Array(n)];
 const tau=2*Math.PI;
 let seed=205557;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
 function event(at,length,pan,fn){
  const first=Math.round(at*rate);
  const l=Math.cos((pan+1)*Math.PI/4),r=Math.sin((pan+1)*Math.PI/4);
  for(let i=0;i<length*rate&&first+i<n;i++){
   const v=fn(i/rate,i/(length*rate));
   if(first+i>=0){mix[0][first+i]+=v*l;mix[1][first+i]+=v*r}
  }
 }
 // Damped metal resonances with independent spring and contact transients.
 function tick(at,power,size,pan){
  const pitch=(1+.08*random())/size;
  let prev=0;
  event(at,.14*size,pan,t=>{
   const a=t*pitch,s=tau*a,q=random(),contact=q-prev*.84;prev=q;
   return power*(1-Math.exp(-a*18000))*(.42*contact*Math.exp(-620*a)+
    (.36*Math.sin(s*1054)+.18*Math.sin(s*2421)+.26*Math.sin(s*456))*Math.exp(-225*a)
    +.08*Math.sin(s*3107)*Math.exp(-79*a)+.26*Math.sin(s*171)*Math.exp(-142*a));
  });
 }
 function thunk(at,power){
  tick(at,power*.62,1.9,-.11);
  tick(at+.013,power*.32,.76,.23);
  event(at,.94,0,t=>power*.73*(1-Math.exp(-t*422))*Math.exp(-t*8.4)*
    (Math.sin(tau*(44*t+1.3*(1-Math.exp(-66*t))))+.16*Math.sin(tau*94*t)*Math.exp(-t*23)));
 }
 function air(at,span,power,pan,scale){
  let slow=0,fast=0,drift=0;
  event(at,span,pan,(t,u)=>{
   const swell=Math.sin(Math.PI*u)**2;
   const a=.006*scale*(1+5*swell);
   const white=random();
   fast+=(white-fast)*Math.min(.96,a*2.8);
   slow+=(fast-slow)*a*.21;
   drift+=(white-drift)*.006;
   return ((fast-slow)*1.3+drift*4)*swell*power;
  });
 }
 function ratchet(at,span,count,power,pan){
  for(let i=0;i<count;i++){
   const u=(i+.3)/count,s=Math.acos(1-2*u)/Math.PI;
   tick(at+s*span,power*(.75+.25*random()),.54+.33*s,pan*(1-2*s));
  }
  air(at,span,power*.73,pan*.35,3.4);
 }
 // Iris opening and focus travel.
 air(-.2,1.54,.32,-.35,.43);air(-.12,1.74,.28,.42,.56);
 tick(.237,.63,.85,0);ratchet(.26,.68,12,.16,.35);thunk(.94,.38);
 ratchet(1.21,.26,6,.17,-.21);tick(1.474,.45,1.2,.15);
 air(1.34,.63,.27,.53,.72);
 tick(1.74,.63,1.38,-.1);ratchet(1.76,1.13,29,.139,.57);tick(2.89,.62,1.24,.12);
 // Rail releases, soft air displacement, sequential seats, final detent.
 air(2.64,1.27,.54,-.37,.56);air(2.96,1.06,.41,.49,.41);
 thunk(3.3,.94);tick(3.398,.55,1.15,-.1);
 air(3.31,1.56,.48,.38,.76);air(3.46,1.45,.38,-.82,1.24);
 for(let j=0;j<6;j++)tick(4.46+j*.053,.29,.74+j*.12,-.66+j*.23);
 air(3.97,2.93,.26,.15,.31);air(4.06,2.81,.21,-.46,.47);
 air(5.66,1.02,.55,.52,.76);air(5.89,.86,.57,-.36,.83);
 for(let j=0;j<8;j++)tick(6.27+j*.04,.24,.55+j*.12,.66-j*.15);
 thunk(6.62,1.06);
 ratchet(7.09,.37,11,.17,.34);tick(7.465,.69,1.12,.06);
 air(7.42,.56,.26,.13,1.2);tick(7.57,.57,.64,-.08);tick(7.78,.5,.87,.21);
 thunk(7.9,.95);air(7.75,1.94,.36,.34,.24);air(7.67,2.53,.29,-.49,.43);
 tick(8.788,.34,1.27,.12);tick(8.825,.22,.86,-.13);
 // Short early reflections. Quantize only after the stereo sum.
 const wav=Buffer.alloc(44+n*4);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
 wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);wav.writeUInt16LE(4,32);
 wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*4,40);
 for(let i=0;i<n;i++)for(let c=0;c<2;c++){
  const track=mix[c];
  if(i>8000)track[i]+=.12*track[i-1174-c*89]+.079*track[i-2691+c*241]+.064*mix[1-c][i-4949]+.04*track[i-7483];
  const fade=Math.min(1,i/800,(n-i-1)/5600);
  wav.writeInt16LE(Math.round(Math.tanh(track[i]*1.65)*fade*31000),44+i*4+c*2);
 }
 return wav;
}
