import React,{useEffect,useRef,useState} from 'react';
import {Undo2,Trash2,X,Pencil} from 'lucide-react';
import './markup.css';

export function FrameMarkup({source,close,submit,busy,error,progress}){
 const dialog=useRef(),pen=useRef(),[lines,draw]=useState([]),[note,write]=useState('');
 useEffect(()=>{const d=dialog.current;d.showModal();return ()=>d.close()},[]);
 const point=ev=>{
  const b=ev.currentTarget.getBoundingClientRect();
  return [(ev.clientX-b.left)/b.width,(ev.clientY-b.top)/b.height].map(x=>Math.round(1000*Math.max(0,Math.min(1,x))));
 };
 const full=lines.reduce((n,l)=>n+l.length,0)>=4000;
 return <dialog className="frameMarkup" ref={dialog} onCancel={ev=>{ev.preventDefault();if(!busy)close()}}>
  <header><Pencil size={16}/><strong>Scene {source.index+1}</strong> · Frame {source.frame} · {(source.frame/source.fps).toFixed(3)}s
   <button disabled={busy} onClick={close} aria-label="Close frame notes"><X/></button></header>
  <div className="markSurface" style={{aspectRatio:source.ratio,width:'min(100%, '+(54*source.ratio)+'dvh)'}}>
   <img src={source.image} alt="Paused animation" draggable={false}/>
   <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Draw over the area to correct"
    onPointerDown={ev=>{
     if(busy||full||lines.length>=20||!ev.isPrimary)return;
     ev.currentTarget.setPointerCapture(ev.pointerId);pen.current=ev.pointerId;draw([...lines,point(ev)]);
    }}
    onPointerMove={ev=>{
     if(ev.pointerId!==pen.current||full||busy)return;
     const p=point(ev),last=lines.at(-1);
     if(last&&Math.hypot(last.at(-2)-p[0],last.at(-1)-p[1])>=3)draw([...lines.slice(0,-1),last.concat(p)]);
    }} onLostPointerCapture={()=>pen.current=null}>
    {lines.map((p,i)=><g key={i}>{['#24122b','#ffdc41'].map((c,j)=><polyline key={c} points={(p.length===2?p.concat(p):p).join(' ')} fill="none" vectorEffect="non-scaling-stroke" stroke={c} strokeWidth={j?3:5} strokeLinecap="round" strokeLinejoin="round"/>)}</g>)}
   </svg>
  </div>
  <fieldset disabled={busy}>
   <div className="row"><small>{full||lines.length>=20?'Drawing limit reached':'Circle the area you want changed.'}</small>
    <button aria-label="Undo stroke" disabled={!lines.length} onClick={()=>draw(lines.slice(0,-1))}><Undo2/></button>
    <button aria-label="Clear marks" disabled={!lines.length} onClick={()=>draw([])}><Trash2/></button></div>
   <textarea aria-label="Correction" maxLength={1300} placeholder="What should change here?" value={note} onChange={ev=>write(ev.target.value)}/>
   <small role="status">{error||progress||'Sends the marked frame and note to your configured animation agent.'}</small>
   <button className="primary" disabled={!lines.length||!note.trim()} onClick={()=>submit(note.trim(),{frame:source.frame,hash:source.hash,strokes:lines})}>{busy?'Preparing revision…':'Preview correction'}</button>
  </fieldset>
 </dialog>;
}
