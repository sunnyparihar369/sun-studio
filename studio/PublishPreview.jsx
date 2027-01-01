import React,{useEffect,useRef} from 'react';
import {ChevronLeft,ChevronRight,Download,Image as Frame} from 'lucide-react';
import {frameTime,sceneFrame} from './publish-format.mjs';

export function PublishPreview({job,media,draft,edit,locked,yt,ig,cover,caption,targets,review,visibility}){
 const player=useRef(null);
 const {vertical,short,seconds,fps,frameCount,width,height,youtube}=media;
 const scene=job.episode.scenes[draft.scene]?draft.scene:0;
 const frame=Math.min(frameCount-1,Math.max(0,draft.coverFrame??sceneFrame(job.episode,scene,media)));
 const stamp=frameTime(frame,fps);
 const previewYT=yt||!ig;
 const jump=()=>{
  const v=player.current;
  if(vertical&&v?.readyState>=1){v.pause();v.currentTime=(frame+.25)/fps}
 };
 useEffect(jump,[job.movie,frame,vertical,fps,review]);
 function select(n){
  const index=Math.max(0,Math.min(frameCount-1,n));
  let start=0,shot=0;
  for(const [i,s] of job.episode.scenes.entries()){
   start+=Math.max(15,Math.round(s.durationSec*fps));shot=i;
   if(index<start)break;
  }
  if(frame===index)jump();
  edit({...draft,scene:shot,coverFrame:index});
 }
 const saved=cover&&draft.coverFrame===frame;
 return <section className={'publishPreview'+(vertical?' portrait':'')}>
  <div className="formatList">
   {previewYT&&<strong>{youtube}</strong>}
   {(ig||!yt)&&media.reel&&<strong>Instagram Reel</strong>}
   <small>{width&&height?width+' × '+height+' · ':''}{vertical?'9:16':'16:9'} · {Number(seconds.toFixed(3))}s{!width?' · Estimated':''}</small>
  </div>
  {previewYT&&<p>{short?'Vertical video within YouTube’s three-minute Shorts limit.':vertical?'Over three minutes. YouTube will treat this as long-form.':'Landscape video. YouTube will treat this as long-form regardless of length.'}</p>}
  {ig&&!vertical&&<p className="notice">This export is landscape. For a full-screen Reel, export a 9:16 version.</p>}
  <div className="publishStage">
   {job.movie&&<video ref={player} controls playsInline preload="auto" aria-label="Export preview" src={job.movie}
    onLoadedMetadata={jump} poster={!vertical&&cover||undefined}/>}
   <div className="publishDetails">
    {review&&targets.map(t=><article key={t.key} className="postPreview">
     <small>{t.platform==='youtube'?youtube+' · '+visibility:'Instagram Reel'} · {t.handle||t.name}</small>
     <strong>{t.platform==='youtube'?draft.title:caption}</strong>
     {t.platform==='youtube'&&<p>{draft.description}</p>}
    </article>)}
    {vertical&&job.movie&&<><strong>Cover frame · {stamp}</strong>
     {!review&&<fieldset disabled={locked}>
      <div className="frameScrub">
       <button aria-label="Previous frame" disabled={!frame} onClick={()=>select(frame-1)}><ChevronLeft/></button>
       <input aria-label="Cover frame" type="range" min="0" max={frameCount-1} value={frame} aria-valuetext={stamp} onChange={ev=>select(Number(ev.target.value))}/>
       <button aria-label="Next frame" disabled={frame===frameCount-1} onClick={()=>select(frame+1)}><ChevronRight/></button>
      </div>
      <label>Jump to scene<select value={scene} onChange={ev=>select(sceneFrame(job.episode,Number(ev.target.value),media))}>
       {job.episode.scenes.map((s,i)=><option key={i} value={i}>{i+1} · {s.chapter}</option>)}
      </select></label>
      <button className="outline" onClick={()=>select(Math.floor(player.current.currentTime*fps))}><Frame/> Use current video frame</button>
     </fieldset>}
     {saved?<a className="frameDownload" href={cover} download="portrait-cover.jpg"><Download/> Download cover · 1080 × 1920</a>:
       !review&&<p>Save to create a portrait cover from this frame.</p>}
     {previewYT&&short&&<p>YouTube uses a video frame. In the YouTube mobile app, edit this Short’s thumbnail and pick the frame at <strong>{stamp}</strong>. The JPEG is for reuse elsewhere.</p>}
     {ig&&<p>The Reel upload includes the video and caption. The cover JPEG is a separate download.</p>}
    </>}
   </div>
  </div>
 </section>;
}
