// Trusted user-supplied BVH -> plain numeric motion curves for a spatial shot.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js';
import {AnimationMixer,LoopOnce,Vector3} from 'three';

export function capture(source,count=18){
 if(!Number.isInteger(count)||count<2||count>60)throw Error('Choose 2 to 60 sample poses.');
 if(source.length>12*1024*1024||!/^HIERARCHY\s+ROOT\s+/i.test(source.trim())||!/^MOTION\s*$/m.test(source)
    ||!/^Frames:\s*\d+/m.test(source)||!/Frame Time:\s*[.0-9]+/.test(source))throw Error('Expected a BVH motion capture file up to 12 MB.');
 const {clip,skeleton}=new BVHLoader().parse(source.trim());
 const bones=skeleton.bones,root=bones[0],duration=clip.duration;
 if(bones.length<3||bones.length>160||!(duration>0))throw Error('Choose a rig of 3 to 160 bones with several poses.');
 const parents=bones.map(b=>bones.indexOf(b.parent));
 const mixer=new AnimationMixer(root);
 const take=mixer.clipAction(clip);take.setLoop(LoopOnce,1);take.clampWhenFinished=true;take.play();
 const poses=[];
 for(let n=0;n<count;n++){
  mixer.setTime(duration*n/(count-1));root.updateMatrixWorld(true);
  poses.push(bones.map(b=>b.getWorldPosition(new Vector3()).toArray()));
 }
 const coords=poses.flat(),min=j=>Math.min(...coords.map(p=>p[j])),max=j=>Math.max(...coords.map(p=>p[j]));
 const mid=[(min(0)+max(0))/2,min(1),(min(2)+max(2))/2];
 const height=max(1)-mid[1];
 if(!(height>0)||!coords.flat().every(Number.isFinite))throw Error('Invalid capture positions.');
 const scale=2/height;
 const motion=poses.map(row=>row.map(p=>p.map((v,j)=>Math.round((v-mid[j])*scale*1000))));
 const size=Math.max(2.7,(max(0)-min(0))*scale*1.35+(max(2)-min(2))*scale*.8);
 const program=`// Capture length ${duration.toFixed(3)} seconds. Set scene duration to match.
const poses=${JSON.stringify(motion)},parents=${JSON.stringify(parents)};
const at=t*(poses.length-1),k=Math.min(poses.length-2,Math.floor(at)),u=at-k;
const joints=poses[k].map((p,i)=>p.map((v,j)=>mix(v,poses[k+1][i][j],u)/1000));
cinema.lens([0,1,0],52,${size.toFixed(3)}*Math.max(1,H/W),.32,.07);
sky('#152137','#171426',.85);cinema.lightRig(-.8,2.3,4);
watchPoint('hips',...joints[0]);
shape('box',0,-.045,0,${Math.ceil(size)*2},.09,${Math.ceil(size)*2},'#1a2940');
for(let j=0;j<joints.length;j++){
 const p=joints[j],q=parents[j];
 if(q>=0)segment(joints[q],p,.066,'#e4edff');
 shape('sphere',...p,.085,.085,.085,'#ffad39');
}`;
 if(program.length>24000)throw Error('Too many poses. Lower the sample count or simplify finger joints.');
 return program;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,src,dest,n='18']=process.argv;
 if(!src||!dest)throw Error('Usage: node scripts/capture.mjs input.bvh output.txt [poses]');
 writeFileSync(dest,capture(readFileSync(src,'utf8'),Number(n)),{flag:'wx'});
 console.log('Load '+dest+' in the source editor for a 3D shot.');
}
