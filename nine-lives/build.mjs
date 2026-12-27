import {compileMotion} from '../studio/creative.mjs';
import {paintFrame,validateFrame} from '../src/motion.mjs';
import {createCanvas} from '@napi-rs/canvas';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

export const path='out/nine-lives';
const fps=30,background='#131322',format='16x9';
export const shots=[
 ['midcentury-toon','Wake up',150,'Something just moved.'],
 ['risograph','Rooftops',100,'There it goes, across the rooftops.'],
 ['manga-panels','Leap',100,'A paw, a glance, a leap.'],
 ['pop-art','Bounce',100,'One bounce sends the ball through the roof.'],
 ['stained-glass','Prism',150,'Every pane catches a little red.'],
 ['paper-lantern','Uphill',150,'Since when does a ball roll uphill?'],
 ['cel-anime-80s','Downpour',150,'Someone must be pulling the string.'],
 ['art-deco','Midnight',150,'One more second.'],
 ['crayon-book','The other end',150,'At the other end, a kitten.']
];
fs.mkdirSync(path+'/reels',{recursive:true});
export async function render(name,length,draw){
 const c=createCanvas(1920,1080),ctx=c.getContext('2d');
 const file=path+'/reels/'+name+'.mp4';
 const encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-r','30','-i','-','-an','-c:v','libx264','-crf','15','-threads','5','-preset','veryfast','-pix_fmt','yuv420p','-colorspace','bt709','-vf','scale=out_color_matrix=bt709',file],{stdio:['pipe','inherit','inherit'],windowsHide:true});
 const closed=once(encoder,'close');
 try{
  for(let i=0;i<length;i++){
   draw(ctx,i);
   await new Promise((ok,bad)=>encoder.stdin.write(c.data(),err=>err?bad(err):ok()));
  }
 }finally{encoder.stdin.end()}
 if((await closed)[0])throw Error('Encoding failed');
 console.log('Rendered',name,length)
}
export function track(s){
 return JSON.parse(gunzipSync(fs.readFileSync('public/motion/'+s.motionCode.hash+'.json.gz'))).map(validateFrame)
}
export async function build(ids){
 for(const [j,[style,chapter,frames,narration]] of shots.entries()){
  if(!ids.includes(j+1))continue;
  const code='nineLives('+(j+1)+', t);';
  const motion=await compileMotion({code,frames,fps,format,background,speechMode:'off'});
  const shot={id:'life'+(j+1),chapter,type:j===0?'hook':j===8?'outro':'scene',durationSec:frames/fps,cleanPlate:true,narration,transition:'cut',data:{headline:chapter},
   film:{number:1,beat:narration,set:'',action:'',light:'',camera:'',backdrop:'',foreground:''},
   art:{title:chapter,focus:chapter,background,face:'sans',ink:'#fff8dc',accent:'#f83228',motion:'custom',image:'/motion/'+motion.hash+'.png'},
   motionCode:{code,format,attempt:1,review:'Nine Lives / '+style,...motion}};
  fs.writeFileSync(path+'/'+shot.id+'.json',JSON.stringify(shot,null,2));
  const ops=track(shot);
  await render(shot.id,frames,(ctx,i)=>paintFrame(ctx,ops[i],960,540,background,{},createCanvas))
 }
}
export function template(){
 const scenes=shots.map((_,j)=>JSON.parse(fs.readFileSync(path+'/life'+(j+1)+'.json')));
 const e={id:'nine-lives',title:'Nine Lives',channelHandle:'',fps,quality:1080,format,animation:'preset',speechMode:'off',scenes};
 fs.writeFileSync('episodes/studio-nine-lives.json',JSON.stringify(e,null,2)+'\n');
 const hashes=scenes.map(s=>'!public/motion/'+s.motionCode.hash+'*');
 const ignore=fs.readFileSync('.gitignore','utf8').replace(/# Nine Lives\r?\n(?:!public\/motion\/[a-f0-9]{64}\*\r?\n?)+/g,'').trimEnd();
 fs.writeFileSync('.gitignore',ignore+'\n# Nine Lives\n'+hashes.join('\n')+'\n')
}
if(process.argv[1]?.endsWith('build.mjs')){
 const args=process.argv.slice(2);
 await build(args.length?args.map(Number):shots.map((_,i)=>i+1));
 if(!args.length||args.includes('template'))template();
}
