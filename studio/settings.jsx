import {qualityModes} from '../src/cinema/sampling.mjs';
import {directions} from './explainer-directions.mjs';
import React from 'react';
import {Film,Smartphone} from 'lucide-react';
import {defaults,dimensions,shotCount,specification} from './spec.mjs';

export function validSpec(settings){
 try{specification(settings);return true}catch{return false}
}
export function MotionQuality({value='live',onChange,disabled=false}){
 return <label>Motion sampling<select value={value} disabled={disabled} onChange={ev=>onChange(ev.target.value)}>
  {Object.entries(qualityModes).map(([k,n])=><option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)} · {n}×</option>)}
 </select>
 <small>{value==='live'?'One sample per frame.':qualityModes[value]+' samples per exported frame. Slower export, smoother motion. Playback stays at 1×.'}</small>
 </label>;
}
export function VideoSettings({value:v,onChange,template}){
 const choose=kind=>{if(kind!==v.kind)onChange(defaults(kind))};
 const field=key=>({value:v[key],onChange:ev=>onChange({[key]:Number(ev.target.value)})});
 const [w,h]=dimensions(v);
 const max=v.kind==='short'?3:30;
 const valid=validSpec(v);
 return <div className="outputSettings">
 <div className="kindOptions">{[['long','Long-form',Film],['short','Shorts',Smartphone]].map(([key,label,Icon])=>
  <button key={key} aria-pressed={v.kind===key} onClick={()=>choose(key)}><Icon/>{label}</button>)}</div>
 <label>Animation mode<select value={v.animation||'preset'} onChange={ev=>onChange({animation:ev.target.value})}>
  <option value="spatial">Creative Animator · 3D & explainers</option>
  <option value="creative">Creative Animator · 2D code</option><option value="preset">Preset animation · faster</option>
 </select></label>
 {v.animation==='creative'&&<p>Draws 2D vector animation, including isometric scenes. Describe the subject and the change you want to see.</p>}
 {v.animation==='spatial'&&<>
 <label>Explainer direction<select aria-label="Explainer direction" value={v.explainer||''} onChange={ev=>onChange({explainer:ev.target.value})}>
 <option value="">Original 3D direction</option>
 {Object.entries(directions).map(([id,d])=><option key={id} value={id}>{d.title}</option>)}
 </select></label>
 {directions[v.explainer]&&<p>{directions[v.explainer].note} Labels and declared subjects are checked in both formats.</p>}
 <label>Speaking characters<select value={v.speechMode||'auto'} onChange={ev=>onChange({speechMode:ev.target.value})}>
 <option value="auto">Director chooses per shot</option><option value="host">Presenter in every shot</option><option value="off">Off-screen narration</option>
 </select></label>
 <p>Describe the action and the look you want. The director plans each shot around its subject and uses speech timing when available.</p>
 </>}
 {['creative','spatial'].includes(v.animation)&&<p>Allow one AI request to plan each group of up to eight shots, then at least two per shot for animation and visual review. Revisions can use more.</p>}
 <div className="formatGrid">
 <label>Aspect ratio<select value={v.format} onChange={ev=>onChange({format:ev.target.value})}><option value="16x9">16:9 Landscape</option><option value="9x16">9:16 Portrait</option></select></label>
 <label>Frame rate<select {...field('fps')}><option value={30}>30 fps</option><option value={60}>60 fps</option></select></label>
 <label>Render quality<select {...field('quality')}>{[480,720,1080,2160].map(q=><option key={q} value={q}>{q}p</option>)}</select></label>
 </div>
 {(template||['creative','spatial'].includes(v.animation))&&<MotionQuality value={v.renderMode} onChange={renderMode=>onChange({renderMode})}/>}
 {['creative','spatial'].includes(v.animation)&&<label><input type="checkbox" checked={!!v.refinement} onChange={ev=>onChange({refinement:ev.target.checked})}/> Allow extra revisions for difficult shots
 <small>Up to 6 attempts, or 9 for physical action. Extra AI requests may cost more. Stops on approval.</small></label>}
 {template?<p>Saved templates use their existing shots and timing. Start from a brief to set a new duration.</p>:<>
 <div className="durationRow"><span>Target duration</span>
 <label><input type="number" min="0" max={max} value={Math.floor(v.duration/60)} onChange={ev=>onChange({duration:Number(ev.target.value)*60+v.duration%60})}/> min</label>
 <label><input type="number" min="0" max="60" value={v.duration%60} onChange={ev=>onChange({duration:Math.floor(v.duration/60)*60+Number(ev.target.value)})}/> sec</label>
 </div>
 {!valid&&<p className="error">Choose between 5 seconds and {max} minutes.</p>}
 {v.kind==='short'&&v.format==='16x9'&&<p className="error">Landscape uses Shorts pacing. Choose portrait for a YouTube Short.</p>}
 </>}
 <small>{w} × {h} · {v.fps} fps{valid&&!template?' · '+shotCount(v)+' planned shots':''}</small>
 {!template&&<p>The writer plans a complete story for this runtime. A second reading may use extra voice credits if the first cannot fit naturally.</p>}
 </div>
}
