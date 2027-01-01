// Pure functions installed in the shot isolate. Paths and phase values can be
// reused for characters, props, the camera, or a 2D composition.
export const cameraTools=`
const cinema=(()=>{
 function rail(points,u=t){
  if(!Array.isArray(points)||points.length<2||points.length>32)throw Error('Use 2–32 camera or motion waypoints');
  const last=points.length-1,where=clamp(u)*last,i=Math.min(last-1,Math.floor(where)),q=where-i;
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(last,i+2)];
  return b.map((value,j)=>{
   const m=.5*(c[j]-a[j]),n=.5*(d[j]-value),change=c[j]-value;
   return value+q*(m+q*(3*change-2*m-n+q*(m+n-2*change)));
  });
 }
 function strike(at=moment,lead=.48,recovery=.54){
  const dt=(t-at)*duration;
  if(!(lead>0&&recovery>0))throw Error('Strike timing is in positive seconds');
  const reach=beat(-lead*.36,0,dt)*(1-beat(.036,recovery,dt));
  const load=beat(-lead,-lead*.36,dt)*(1-beat(-lead*.36,0,dt));
  const recoil=beat(0,.095,dt)*(1-beat(.095,recovery+.095,dt));
  const shock=dt<0?0:Math.exp(-dt*14)*cos(dt*48);
  return {dt,load,reach,recoil,shock};
 }
 function pass(speed=24,relative=6,lane=1.65,at=moment){
  if(!(speed>relative&&relative>0&&lane>0))throw Error('Use positive speeds with the leader slower than the passing car');
  // Both cars face -Z. The camera rig follows the faster car, so +Z moves
  // toward the rear. Do not return to the original lane until the car clears.
  const dt=(t-at)*((frameCount-1)*duration/frameCount),gap=dt*relative;
  const laneX=g=>mix(-lane,lane,1-beat(5.6,5.6+speed*.94,Math.abs(g)));
  const x=laneX(gap),dx=(laneX(gap+.01*relative)-laneX(gap-.01*relative))/.02;
  const roll=-.024*(laneX(gap+.08*relative)-2*x+laneX(gap-.08*relative))/.0064;
  const travel=speed*seconds;
  return {travel,gap,x,rivalTravel:travel-gap,rivalX:-lane,yaw:-Math.atan2(dx,speed),roll:Math.max(-.065,Math.min(.065,roll))};
 }
 function current(point,flow,seed=0,amplitude=.08){
  const q=rand(seed)*2*PI;
  return point.map((p,j)=>p+seconds*flow[j]+amplitude*(sin(seconds*(.71+.09*j)+q+2*j)-sin(q+2*j)));
 }
 function swim(rate=.36,glide=.58,phase=0){
  // Forward phase increases slowly on the glide and quickly on the stroke.
  const clock=2*PI*rate*seconds+phase;
  return clock+Math.min(.95,Math.max(0,glide))*sin(clock);
 }
 function separate(i,count,at=moment){
  if(!Number.isInteger(i)||!Number.isInteger(count)||i<0||i>=count)throw Error('Use a zero-based part index and a positive part count');
  const u=count===1?0:i/(count-1);
  const open=beat(at*(.07+.4*u),at*.95,t);
  const seat=beat(at+(1-at)*(.08+.36*(1-u)),at+(1-at)*(.79+.17*(1-u)),t);
  return open*(1-seat);
 }
 // Continuous, seekable ballistic arcs with energy loss on each ground hit.
 function bounce(height,elapsed=seconds,restitution=.55,gravity=9.81){
  if(!(height>=0&&gravity>0&&restitution>=0&&restitution<1))throw Error('Invalid bounce parameters');
  const first=Math.sqrt(2*height/gravity);
  if(elapsed<=0)return height;
  if(elapsed<first)return height-gravity*elapsed*elapsed/2;
  let dt=elapsed-first,flight=2*first*restitution;
  for(let j=0;j<96&&flight>.0001;j++){
   if(dt<flight)return Math.max(0,gravity*.5*dt*(flight-dt));
   dt-=flight;flight*=restitution;
  }
  return 0;
 }
 function hinge(root,target,a,b,side=1){
  if(!(a>0&&b>0))throw Error('Limb lengths must be positive');
  const [x,y]=root,dx=target[0]-x,dy=target[1]-y,r=Math.hypot(dx,dy);
  const d=Math.max(.00001,Math.abs(a-b),Math.min(r,a+b));
  const u=r?dx/r:1,v=r?dy/r:0,l=(a*a-b*b+d*d)/(2*d);
  const h=Math.sqrt(Math.max(0,a*a-l*l))*(side<0?-1:1);
  return {joint:[x+l*u-h*v,y+l*v+h*u],tip:[x+u*d,y+v*d],reachable:Math.abs(d-r)<.0001};
 }
 function lens(target,mm=50,size=2.5,azimuth=0,elevation=.1){
  if(!(mm>=12&&mm<=96&&size>0))throw Error('Use a 12 to 96 mm lens and positive frame height.');
  const distance=mm*size/24,arm=cos(elevation)*distance;
  camera(target[0]+arm*sin(azimuth),target[1]+distance*sin(elevation),target[2]+arm*cos(azimuth),...target,360*Math.atan(12/mm)/PI);
 }
 function lightRig(angle=.7,power=2.2,ratio=4,warm='#ffe4bf',cool='#b7d8ff'){
  if(!(ratio>=1&&power>0&&power<=40))throw Error('Use a key to fill ratio >= 1 and power up to 40');
  const x=sin(angle)*5,z=cos(angle)*5;
  light(x,5,z,warm,power,'sun');
  light(-x,2,z,cool,power/ratio,'sun');
  light(-x,4,-z,cool,power*.7,'sun');
 }
 return {rail,strike,pass,current,swim,separate,bounce,hinge,lens,lightRig};
})();
`;

const guides={
 action:'cinema.strike(at=moment,leadSeconds=.48,recoverySeconds=.54) returns {dt,load,reach,recoil,shock}. Use load for anticipation, reach for the attacking arm, dt (signed seconds) for contact particles, recoil for the defender and shock for small post-contact reactions. Animate the feet and body weight separately.',
 racing:'cinema.pass(speed=24,relative=6,lane=1.65,at=moment) returns {travel,gap,x,rivalTravel,rivalX,yaw,roll}. In a moving rig, put the passing car at x,0,0 with yaw and roll, the rival at rivalX,0,gap. Pass travel and rivalTravel into coupe in meters. Road marks move +Z with travel. Pick a relative speed that covers the gap within this duration.',
 documentary:'Use cinema.rail with separately timed camera and gaze paths to lead the eye from the establishing view to a specific object. Reuse the same coordinate system and landmarks for the close view.',
 underwater:'cinema.swim(cyclesPerSecond=.36,glide=.58,phase=0) returns continuous stroke phase radians for whale or a custom body wave. cinema.current([x,y,z],[vx,vy,vz],seed=0,amplitude=.08) returns a drifting position with a coherent flow and individual eddies. Give marine snow different sizes and depths.',
 product:'cinema.separate(zeroBasedIndex,count,at=moment) returns a 0–1 opening fraction, fully open at the event and reseated by the end. Move each part from its actual mount along its mechanical axis. Keep clearances and silhouettes legible.'
};
export function toolGuide(genre,spatial){
 const advice=genre==='racing'&&!spatial?'Use cinema.pass(speed,relative,lane,at=moment) for travel, gap and lane x, scaled to the screen.':guides[genre];
 return [
  'cinema.rail([[x,y],[x,y],...],u=t) smoothly interpolates 2–32 equally timed points. For 3D, supply [x,y,z] points. Use eased u only for a planned slowdown.',
  spatial?'Optional world(name) gives all frames one lighting environment with reflections. Choose gallery-daylight, noir-maquette, sunlit-concrete, desert-monument, sunset-ocean or stratosphere-noon to fit the brief. The 3D sets are procedural. Keep articulated poses, draw materials and lighting consistent.':'',
  spatial?'lathe([radius,y,radius,y,...],color) turns a detailed profile of 3–24 points around Y. Use begin and end to place it. Max eight pieces per frame. atmosphere(fogColor,density) sets distance haze once, density 0 to .25. Use a compatible sky. For lighting use finish(name) with matte, paper, stone, enamel, brass, steel or glass.':'',
  advice||''
 ].join('\n');
}
