// The exported file, not the script pacing preset, determines YouTube format.
export function publishingFormat(e,format=e.format,probe){
 const stream=probe?.streams?.[0];
 const fps=e.fps||30;
 const frames=e.scenes.reduce((n,s)=>n+Math.max(15,Math.round(s.durationSec*fps)),0);
 const seconds=Number(probe?.format?.duration)||frames/fps;
 const width=stream?.width,height=stream?.height;
 const vertical=width&&height?height>=width:format==='9x16';
 const short=vertical&&seconds>0&&seconds<=180;
 const frameCount=Number(stream?.nb_frames)||Math.round(seconds*fps);
 return {width,height,seconds,vertical,short,fps,frameCount,
  youtube:short?'YouTube Short':'YouTube long-form',reel:seconds>=3&&seconds<=900};
}

export function sceneFrame(e,index,media){
 let start=0;
 for(let i=0;i<index;i++)start+=Math.max(15,Math.round(e.scenes[i].durationSec*media.fps));
 const duration=Math.max(15,Math.round(e.scenes[index].durationSec*media.fps));
 return Math.max(0,Math.min(media.frameCount-1,start+Math.floor(duration/2)));
}
export function frameTime(frame,fps){
 const ms=Math.round(1000*frame/fps);
 return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
export const customThumbnail=(media,draft)=>!media.short&&!draft.skipCover;
