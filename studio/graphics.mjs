// Keep this function self-contained: both browser drivers evaluate it in a fresh page.
export function probeWebGL(){
 const gl=document.createElement('canvas').getContext('webgl2');
 if(!gl)return '';
 const info=gl.getExtension('WEBGL_debug_renderer_info');
 const name=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
 const ready=gl.getExtension('EXT_color_buffer_float')&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096;
 gl.getExtension('WEBGL_lose_context')?.loseContext();
 return ready&&name&&!/swiftshader|software|llvmpipe|lavapipe|basic render driver|softpipe/i.test(name)?name:'';
}

export function gpuEnabled(){return process.env.SUN_STUDIO_GPU!=='cpu'}
export function graphicsArgs(hardware){
 return hardware?['--enable-gpu','--use-gl=angle',...(process.platform==='win32'?['--use-angle=d3d11']:[])]:
 ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'];
}
