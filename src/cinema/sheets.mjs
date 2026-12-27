import {expose} from './tools.mjs';

// Register additional local animation cels here. Each hold is in frames at 30 fps.
// A cue uses a zero-based drawing number, duration, and an optional portrait focus.
export const sheets=[
 // {id:'flight',asset:'flight',title:'A bird takes off',columns:3,rows:2,
 //  cues:[[0,6,.4],[1,2,.42],[2,2,.48],[3,3,.5],[4,4,.53],[5,10,.56]]}
];

const slug=/^[a-z][a-z0-9-]{0,47}$/;
export function sequence({id,asset,title,columns,rows,cues}){
 if(!slug.test(id)||!slug.test(asset)||typeof title!=='string'||!title.trim()||title.length>120||
    ![columns,rows].every(n=>Number.isInteger(n)&&n>0&&n<=32)||
    !Array.isArray(cues)||!cues.length||cues.length>3600)throw Error('Invalid sheet '+id);
 let frames=0;
 const exposure=cues.map(([index,hold,focus=.5])=>{
  if(!Number.isInteger(index)||index<0||index>=columns*rows||!Number.isInteger(hold)||hold<1||
     !Number.isFinite(focus)||focus<0||focus>1)throw Error('Check drawing, duration and focus for '+id);
  frames+=hold;
  return {index,end:frames,focus}
 });
 if(frames>36000)throw Error('Split the sheet into shorter shots');
 return {seconds:frames/30,assets:[asset],draw(g,t){
  const frame=Math.min(frames-1,Math.floor(t*30+1e-6));
  const {index,focus}=exposure.find(cue=>frame<cue.end);
  const im=g.images[asset],w=im.width/columns,h=im.height/rows;
  expose(g,[im,(index%columns)*w,Math.floor(index/columns)*h,w,h],g.v?focus:.5)
 }}
}
