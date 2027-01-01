import fs from 'node:fs';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {publishingFormat,sceneFrame} from './publish-format.mjs';

const probes=new Map();
export function mediaInfo({e,meta,file,ready}){
 if(!ready)return publishingFormat(e,meta.format);
 const {size,mtimeMs}=fs.statSync(file);
 const key=file+'-'+size+'-'+mtimeMs;
 if(probes.has(key))return probes.get(key);
 let probe;
 try{
  probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,nb_frames:format=duration','-of','json',file],
   {windowsHide:true,timeout:5000,stdio:['ignore','pipe','pipe']}));
 }catch{/* A moved export can still be previewed with its saved timeline. */}
 const media=publishingFormat(e,meta.format,probe);
 if(probes.size>=100)probes.clear();
 probes.set(key,media);
 return media;
}

export async function portraitFrame(file,media,frame){
 if(!Number.isInteger(frame)||frame<0||frame>=media.frameCount)throw Error('Choose a frame in the exported video.');
 // Studio exports constant frame rate. Seek just before the target to avoid
 // a rounded decimal timestamp falling on the following frame.
 const seek=Math.max(0,(frame-.1)/media.fps).toFixed(6);
 const {stdout}=await promisify(execFile)('ffmpeg',['-nostdin','-v','error','-ss',seek,'-i',file,'-map','0:v:0','-frames:v','1',
  '-vf','scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,setsar=1',
  '-q:v','2','-c:v','mjpeg','-f','image2pipe','pipe:1'],{encoding:'buffer',maxBuffer:8*1024*1024,timeout:15000,windowsHide:true});
 if(!stdout.length)throw Error('Could not extract the selected frame. Choose an earlier frame.');
 return stdout;
}
export function selectedFrame(e,d,media){
 return d.coverFrame??sceneFrame(e,d.scene,media);
}
