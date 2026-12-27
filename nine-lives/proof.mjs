import {paintFrame} from '../src/motion.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {writeFileSync,mkdirSync} from 'node:fs';
const dir='out/nine-lives';
mkdirSync(dir,{recursive:true});
const list=process.argv.slice(2).map(Number);
const w=448,h=252;
const grid=createCanvas(w*3,h*list.length),p=grid.getContext('2d');
for(const [i,name] of list.entries()){
 for(const [j,t] of (name===1?[.15,.54,.82]:name===3?[.27,.42,.77]:[.12,.52,.87]).entries()){
  const c=createCanvas(960,540);
  paintFrame(c.getContext('2d'),[['chase',name,t]],960,540,'#130e1a',{},createCanvas);
  p.drawImage(c,j*w,i*h,w,h)
 }
}
writeFileSync(dir+'/proof'+list[0]+'.jpg',grid.toBuffer('image/jpeg',94));
