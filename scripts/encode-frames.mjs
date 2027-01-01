import {spawn} from 'node:child_process';
import {once} from 'node:events';

// Remotion may finish tabs out of order. Limit the queue and honor FFmpeg backpressure.
export async function encodeFrames(render,options,output,encoder){
 const [first,last]=options.frameRange;
 const input=options.rgba?['-f','rawvideo','-pix_fmt','rgba','-video_size',options.rgba]:
  ['-f','image2pipe','-vcodec','mjpeg'];
 const proc=spawn('ffmpeg',['-nostdin','-v','error','-y','-framerate',String(options.composition.fps),
  ...input,'-i','pipe:0','-an',...encoder,'-movflags','+faststart',output],
  {stdio:['pipe','ignore','inherit'],windowsHide:true});
 let error,next=first,writing=Promise.resolve();
 proc.stdin.on('error',e=>{error=e});
 const finished=once(proc,'close').then(([code])=>{if(code)error??=Error('FFmpeg exited '+code)},e=>{error=e});
 const pending=new Map();
 try{
  await render({...options,outputDir:null,imageFormat:'jpeg',jpegQuality:95,onStart:()=>{},onFrameUpdate:()=>{},
   onFrameBuffer(buffer,frame){
    pending.set(frame,buffer);
    writing=writing.then(async()=>{
     if(error)throw error;
     if(pending.size>32)throw Error('Encoder queue exceeded 32 frames');
     while(pending.has(next)){
      const bytes=pending.get(next);
      pending.delete(next++);
      await new Promise((resolve,reject)=>proc.stdin.write(bytes,e=>e?reject(e):resolve()));
     }
    });
    return writing;
   }});
  await writing;
  if(next!==last+1||pending.size)throw Error('Incomplete hardware-encoded scene');
  proc.stdin.end();
  await finished;
  if(error)throw error;
 }finally{
  if(proc.exitCode===null)proc.kill();
  await finished;
 }
}
