// CPU triangle rasterizer for the local player, stills and headless export.
// Points are [pixel x, pixel y, distance to lens, texture u, texture v, irradiance].
const surfaces=new WeakMap();
export function raster(g,tex){
 const {W,H,c}=g;
 let p=surfaces.get(c);
 if(!p){
    const s=g.surface(W,H),ctx=s.getContext('2d');
    p={s,ctx,image:ctx.createImageData(W,H),depth:new Float32Array(W*H)};
    surfaces.set(c,p)
 }
 const dst=p.image.data,depth=p.depth;
 depth.fill(Infinity);dst.fill(0);
 const {w,h,data}=tex;
 function tri(a,b,d){
   const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],d[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],d[0])));
   const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],d[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],d[1])));
   const dx=b[0]-a[0],dy=b[1]-a[1],ex=d[0]-a[0],ey=d[1]-a[1],det=dx*ey-dy*ex;
   if(Math.abs(det)<.0001)return;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const X=x-a[0],Y=y-a[1],s=(ey*X-ex*Y)/det,t=(dx*Y-dy*X)/det,r=1-s-t;
     if(r<-.00001||s<-.00001||t<-.00001)continue;
     const z=a[2]*r+b[2]*s+d[2]*t,k=x+y*W;
     if(z>=depth[k])continue;
     const U=(a[3]*r+b[3]*s+d[3]*t)*(w-1),V=(a[4]*r+b[4]*s+d[4]*t)*(h-1);
     if(U<0||V<0||U>=w-1||V>=h-1)continue;
     const u=U|0,v=V|0,i=4*(u+w*v);
     if(data[i+1]>66&&data[i+1]>data[i]*1.38&&data[i+1]>data[i+2]*1.12)continue;
     const light=a[5]*r+b[5]*s+d[5]*t,fu=U-u,fv=V-v;
     const f=(1-fu)*(1-fv)*light,l=fu*(1-fv)*light,o=(1-fu)*fv*light,j=fu*fv*light;
     let m=k*4;
     for(let ch=0;ch<3;ch++){
       const n=i+ch;
       dst[m+ch]=data[n]*f+data[n+4]*l+data[n+w*4]*o+data[n+w*4+4]*j
     }
     if(dst[m+1]>dst[m]*1.24&&dst[m+1]>dst[m+2]*1.13){dst[m+1]=(dst[m+2]+dst[m])*.49}depth[k]=z;dst[m+3]=255
   }
 }
 function grid(rows,cols,vertex){
   let prev;
   for(let y=0;y<=rows;y++){
     const row=[];
     for(let x=0;x<=cols;x++){
       const a=vertex(x/cols,y/rows);row.push(a);
       if(y&&x){tri(prev[x-1],prev[x],a);tri(prev[x-1],a,row[x-1])}
     }
     prev=row
   }
 }
 function draw(){p.ctx.putImageData(p.image,0,0);c.drawImage(p.s,0,0)}
 return {grid,draw}
}
export function section(points,k){
 let i=0;while(i<points.length-2&&points[i+1][0]<k)i++;
 const a=points[i],b=points[i+1],r=(k-a[0])/(b[0]-a[0]);
 return a.slice(1).map((v,n)=>v+(b[n+1]-v)*r)
}
