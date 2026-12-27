// From the project root run node design/github.mjs on Windows. The launch
// illustration shares the cat, yarn and paper texture with Nine Lives.
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {drawing} from '../src/cinema/nine.mjs';
import {cast} from '../studio/cast.mjs';
const dir='docs/media',extras='out/publish/brand';
for(const folder of [dir,extras])mkdirSync(folder,{recursive:true});
const logo=await loadImage(Buffer.from(readFileSync('studio/sunny.svg','utf8').replace('<svg ','<svg width="600" height="600" ')));
const ink='#11121a',red='#f03b24',paper='#ffedc3';
const save=(cv,path)=>writeFileSync(path,cv.toBuffer('image/png'));
const title=(c,str,x,y,size,color,font='Franklin Gothic Heavy',align='left')=>{
 c.fillStyle=color;c.font=size+'px "'+font+'",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
};
function banner(height,file){
 const cv=createCanvas(1600,height),c=cv.getContext('2d');
 c.lineJoin=c.lineCap='round';
 const g=drawing(c),{grad,put,back,rect,line,dot,dots,star,face,ball}=g;
 rect(0,0,1600,height,grad(0,0,1420,height,'#ffdf85','#ffc64e','#ffac3b'));
 dots(800,0,830,height,9,1.24,'#ed77254b');
 const cy=height*.5;
 dot(1315,cy+40,308,'#fc6b31');
 dot(1315,cy+40,335,null,'#fff7bf9c',2);
 dot(1315,cy+40,347,null,'#fff7bf55',1.7);
 for(const [x,y,s] of [[908,70,22],[1512,58,27],[970,125,10],[881,cy+22,16],[1048,46,12],[1554,cy-4,15],[774,53,12],[1068,cy+112,21]]){
  star(x,y,s,s*.22,4,paper,.13)
 }
 line([1631,cy+64,[1456,cy+206,1290,cy-28,1093,cy+48],[969,cy+97,1023,cy+184,924,cy+165],[845,cy+150,882,cy+94,925,cy+123],[986,cy+164,859,cy+199,799,cy+119]],red,8);
 const scale=height<450?3.76:3.99;
 face(1309,cy+105,scale,.105,-.6,1,{eye:'#ecf872',ear:'#ff9f80'},.07);
 ball(805,cy+116,41,-.89,ink);
 dot(136,cy-30,66,ink);
 c.drawImage(logo,80,cy-86,112,112);
 title(c,'Sunny Studio',223,cy-29,112,ink);
 title(c,'Open-source, AI-native animation studio',85,cy+100,36,ink,'Franklin Gothic Demi');
 put(0,0,1.68);g.texture(createCanvas,.079);back();
 save(cv,file)
}
banner(456,dir+'/sunny-studio.png');
banner(400,extras+'/cover.png');
{
 const cv=createCanvas(512,512),c=cv.getContext('2d');c.fillStyle=ink;c.fillRect(0,0,512,512);
 c.drawImage(logo,48,48,416,416);save(cv,extras+'/avatar.png')
}
{
 const cv=createCanvas(1560,528),c=cv.getContext('2d');
 const {grad,rect,glow,dot}=drawing(c);
 rect(0,0,1560,528,grad(0,0,1400,528,'#161620','#101016','#1a1621'));
 for(const [i,member] of cast.entries()){
  const x=145+254*(i%6),y=120+244*Math.floor(i/6);
  const im=await loadImage('studio'+member.src);
  glow(x,y,129,122,['#ffba322c','#3adfab24','#b495fe26','#ff753126','#4dcafe24','#eb628526'][i%6]);
  c.drawImage(im,x-91,y-91,182,182);
  title(c,member.role,x,y+106,24,'#fff7ea','Franklin Gothic Demi','center')
 }
 save(cv,dir+'/crew.png')
}
