// Pure drawing helpers inside the QuickJS isolate. Never pass renderer objects to a shot.
export const explainerTools=`
function beam(from,to,width,color,progress=1){
 const p=clamp(progress);
 if(p>0)segment(from,from.map((x,i)=>mix(x,to[i],p)),width,color,'cylinder',.72);
}
function ring(x,y,z,r,depth,c){
 shape('torus',x,y,z,2*r,2*r,depth/.108,c);
}
function gear(x,y,z,r,teeth,angle,c){
 if(!Number.isInteger(teeth)||teeth<6||teeth>60)throw Error('Use 6–60 gear teeth');
 begin(x,y,z,0,0,angle);
 const pitch=2*PI*r/teeth;
 finish('enamel');
 shape('cylinder',0,0,0,2*r-.22*pitch,.24,2*r-.22*pitch,c,PI/2);
 for(let j=0;j<teeth;j++){
  const a=2*PI*j/teeth;
  shape('round',r*cos(a),r*sin(a),0,pitch*.52,pitch*.456,.229,c,0,0,a);
 }
 finish('steel');
 ring(0,0,.125,.85*r,.034,'#b1c6d2');
 for(let j=0;j<6;j++){
  const a=j*PI/3;
  const px=.571*r*cos(a),py=.571*r*sin(a);
  shape('cylinder',px,py,.12,r*.316,.021,r*.316,'#111c2c',PI/2);
  ring(px,py,.134,r*.165,.013,'#e1d6bd');
 }
 shape('cylinder',0,0,.106,r*.66,.227,r*.66,'#acb8cb',PI/2);
 shape('cylinder',0,0,.221,r*.358,.083,r*.358,'#364553',PI/2);
 shape('box',0,r*.11,.263,.053,r*.192,.019,'#fff8eb');
 finish('matte');end();
}
function vessel(x,y,z,yaw,scale){
 begin(x,y,z,0,yaw,0,scale);
 finish('enamel');
 shape('round',0,.124,0,.557,.263,2,'#172942');
 shape('round',0,.221,0,.57,.076,1.988,'#f2efe5');
 shape('round',0,.37,.688,.488,.23,.373,'#faf7e7');
 shape('box',0,.407,.489,.402,.074,.018,'#202c40');
 const colors=['#cc4c31','#f5a542','#397783','#38597e'];
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  shape('box',(j-1)*.163,.341,(i-2)*.284-.24,.15,.162,.267,colors[(i+j)%4]);
 }
 finish('matte');end();
}
function coinStack(x,z,value,color,unit=100){
 const n=value/unit;
 if(!(n>=0&&n<=60))throw Error('Choose a coin value that yields up to 60 layers.');
 finish('brass');
 for(let i=0;i<n;i++){
  const f=Math.min(1,n-i);
  if(f<.002)continue;
  shape('cylinder',x,.13*(i+f*.5),z,1.16,.121*f,1.16,color);
  shape('torus',x,.13*(i+.94*f),z,1.09,1.09,.088*f,'#fff2bb',PI/2);
 }
 finish('matte');
}
`;
