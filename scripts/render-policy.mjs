import {availableParallelism,freemem,totalmem} from 'node:os';

export function eligible(shot,frames){
 const n=shot.film?.number,m=shot.motionCode;
 // These conditions mirror SceneRenderer and FilmFrame. If a layout may
 // include a title, transition, subtitle or progress bar, use the compositor.
 return !!(m&&m.frames===frames&&shot.cleanPlate&&shot.transition==='cut'&&shot.film&&
  Number.isInteger(n)&&n>0&&n%3!==2&&!shot.audioFile&&!shot.captions?.length&&
  /^#[0-9a-f]{6}$/i.test(shot.art?.background)&&/^[a-f0-9]{64}$/.test(m.hash)&&!m.assets?.length);
}

export function capacity(width,height,spatial,free=freemem(),cores=availableParallelism(),total=totalmem()){
 // Leave room for the OS, FFmpeg, Chrome and interactive editing.
 const budget=Math.min(free/1048576-512,total/1048576*.45);
 const perPage=240+width*height*(spatial?140:40)/1048576;
 const limit=Math.min(Math.floor(budget/perPage),Math.floor(cores/2),4);
 return limit>=4?4:limit>=2?2:1;
}

export function preferred(trials){
 const best=Math.min(...trials.map(t=>t.ms));
 return Math.min(...trials.filter(t=>t.ms<=best*1.05).map(t=>t.workers));
}

export function summarize(frames){
 const ordered=frames.slice().sort((a,b)=>a-b);
 const at=p=>Math.round(100*(ordered[Math.max(0,Math.ceil(ordered.length*p)-1)]||0))/100;
 return {p50:at(.5),p95:at(.95),max:at(1)};
}
