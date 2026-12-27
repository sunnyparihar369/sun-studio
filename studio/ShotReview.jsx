import React from 'react';
import {approach} from './shot-direction.mjs';

export function ShotReview({motion,showSheet=false}){
 const {plan,analysis,inspection}=motion;
 const inspected=inspection?.hash===motion.hash;
 const cue=analysis?.actionFrame;
 const samples=analysis?.samples||[];
 const position=samples.indexOf(cue);
 const frames=position>0?samples.slice(position-1,position+2):[];
 const image='/motion/'+motion.hash+'.png';
 return <>
  {plan&&<section aria-label="Shot direction" style={{overflowWrap:'anywhere'}}>
   <p className="mint"><strong>{approach[plan.genre]?.name}</strong>{Number.isInteger(cue)&&' · Action at frame '+cue}</p>
   <p><strong>{plan.subject}</strong> · {plan.action}</p>
   {frames.length===3&&<div style={{display:'flex',gap:6}}>
    {frames.map((f,k)=>{
     const slot=position+k-1;
     return <figure key={f} style={{margin:0,flex:1,minWidth:0}}>
      <div role="img" aria-label={'Frame '+f} style={{aspectRatio:motion.format==='9x16'?'9/16':'16/9',borderRadius:4,
       backgroundImage:'url('+image+')',backgroundSize:'400% 300%',backgroundPosition:(slot%4*100/3)+'% '+(Math.floor(slot/4)*50)+'%'}}/>
      <figcaption><small>{['Before','Action','After'][k]} · {f}</small></figcaption>
     </figure>;
    })}
   </div>}
   <details><summary>Staging and continuity</summary>
    <p>{plan.setup} {plan.outcome}</p>
    <p><strong>Camera</strong> · {plan.camera}</p>
    <p><strong>Light and detail</strong> · {plan.light} {plan.detail}</p>
    <p><strong>Next cut</strong> · {plan.continuity}</p>
   </details>
   {inspected&&inspection&&<details><summary>What the reviewer saw</summary>
    <p>{inspection.before} {inspection.action} {inspection.after}</p>
    <p>{inspection.craft}</p>
   </details>}
  </section>}
  <p>{motion.review}</p>
  {showSheet&&<img alt="Chronological motion samples" src={analysis?.detailFrames?'/motion/'+motion.hash+'-review.png':image} style={{width:'100%'}}/>}
 </>;
}
