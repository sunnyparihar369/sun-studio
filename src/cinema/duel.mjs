import {S,C,A,M,N,tau,exp,rand,mod,rgba,smooth,u,tile,expose,rain,flash,spray} from './tools.mjs';
// Start frame, source sheet, drawing, focal point for portrait, lens, push-in and impact point.
const beats=[
 [0,'duel',0,.57,.43,1.012,.13],
 [21,'detail',0,.49,.57,1.04,.03],[26,'detail',1,.45,.55,1,.05],[29,'detail',2,.54,.56,1.02,.03],
 [32,'combat',0,.226,.48,1.013,.035],[36,'combat',1,.43,.46,1,.04],
 [39,'detail',3,.61,.424,1,.04],[42,'detail',4,.72,.45,1.02,.1],
 [44,'combat',2,.52,.33,1,.015],[46,'combat',3,.5,.4,1,.021,.5,.22],
 [48,'detail',7,.514,.48,1,.09,.513,.471],
 [51,'duel',1,.47,.395,1,.087,.471,.24],
 [66,'detail',6,.5,.58,1.09,-.06],[70,'detail',8,.49,.53,1.01,.04],
 [73,'combat',4,.34,.39,1.04,.02],[77,'combat',5,.31,.435,1,.02],
 [80,'detail',5,.66,.4,1,.057],[85,'combat',6,.38,.48,1.04,.025],
 [88,'duel',2,.525,.56,1.04,.073],
 [103,'riposte',0,.52,.53,1.022,.05],[106,'riposte',1,.476,.46,1.03,.04],
 [109,'riposte',2,.44,.49,1.028,.01],[112,'riposte',3,.56,.52,1,.03],
 [115,'riposte',4,.47,.43,1.02,.05],[118,'riposte',5,.55,.43,1.02,.035],
 [122,'combat',7,.53,.48,1.086,-.073],[128,'riposte',6,.513,.48,1,.048],
 [133,'riposte',7,.502,.54,1,.013],[137,'detail',6,.49,.61,1.1,.02],
 [140,'riposte',8,.53,.4,1.024,.064,.53,.258],[147,'combat',8,.507,.378,1.022,.07,.513,.28],
 [152,'duel',3,.49,.45,1.013,.12,.5,.48],
 [171,'detail',7,.505,.44,1.1,.26,.512,.456]
];
export function duel(g,t){
 const {c,W,H,box,poly,line,dot,glow,shade,v}=g;
 let f=t*30,i=beats.findLastIndex(b=>f>=b[0]),[start,page,n,x,y,scale,add,ix,iy]=beats[i],end=beats[i+1]?.[0]??180;
 let a=(f-start)/(end-start),impact=ix!==undefined,d=(f-start)/30,jolt=impact?exp(-d*14)*17:2.7;
 let map;
 const art=tile(g,page,n,page==='duel'?2:3);
 if(v && ((f>=44&&f<66)||(f>=103&&f<137))){
    // A separate manga cut for narrow screens preserves both halves of the exchange.
    const counter=f>=103;
    const panels=[
      [0,476,tile(g,'duel',0),.57,.39],
      [485,949,art,.488,.47],
      [1443,477,tile(g,counter?'detail':'duel',counter?2:3,counter?3:2),counter?.51:.71,.405]
    ];
    box(0,0,W,H,'#050711');
    for(let j=0;j<3;j++){
      const [y0,h,src,fx,fy]=panels[j];
      c.save();c.beginPath();c.rect(0,y0,W,h);c.clip();c.translate(0,y0);
      const p=expose({...g,H:h},src,fx,fy,j===1?scale+a*add:1.08+mod(f,35)*.004,S(f*2)*jolt,0);
      if(j===1)map=(x,y)=>{let [a,b]=p(x,y);return [a,b+y0]};
      c.restore()
    }
 }else map=expose(g,art,x,y,scale+a*add+(impact?jolt*.0022:0),S(f*2.06)*jolt,C(f*2.51)*jolt);
 if(i===0){
  const q=smooth(t,0,.67),[X,Y]=map(.404+.56*q,1.018-.5*q);
  flash(g,X,Y,S(Math.PI*q)*.91,380)
 }
 if(f>=26&&f<32)spray(g,t,W*.36,H*.8,2110,.36,372,'#d7f5ff');
 if(f>=88&&f<103){
  const [x,y]=map(.703,.926);spray(g,t,x,y,650,.26,116,'#e8f8ff')
 }
 if(impact){
   const [X,Y]=map(ix,iy);
   c.save();c.globalCompositeOperation='lighter';
   flash(g,X,Y,.26+exp(-d*14)*1.19,528);
   for(let j=0;j<145;j++){
     const angle=tau*rand(587+j),s=rand(j+8)*.44,dt=(d+.016)*(.52+s);
     let r=dt*(550+rand(j+32)*3970);
     let q=r*(.93-rand(j+6)*.33);
     const dx=C(angle),dy=S(angle),fall=dt*dt*731;
     const points=[X+dx*q,Y+dy*q+fall,X+dx*r,Y+dy*r+fall];
     line(points,rgba('#ff6716',.43*rand(j+32)),6);
     line(points,rgba('#ffefa7',.92*rand(j+64)),1.6)
   } c.restore()
 }
 rain(g,t,impact?.55:1);
 if(f>=109&&f<128){
   const z=u(f,109,128);
   for(let j=0;j<301;j++){
    const a=-z*3.25+1.05+rand(j)*.85,l=W*(.19+.42*rand(61+j));
    let x=W*.45+C(a)*l,y=H*.781+S(a)*l;
    line([x,y,x+S(a)*rand(j)*70,y-C(a)*26],rgba('#e4ffff',rand(39+j)*.52),1+rand(j+117)*3)
   }
 }
 shade(.36);
 if(f>170)box(0,0,W,H,rgba('#fff2c9',smooth(f,171,179)));
}
