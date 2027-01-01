// Compare a frame with BOTH neighbours. Count large changes only where the
// surrounding two frames agree. Moving edges and sustained changes are unlikely
// to fill a tile. Results are advisory, never grounds to discard a take.
export function continuity(width,height,cuts=[],channels=4){
 const skip=new Set(cuts),cols=Math.ceil(width/10),rows=Math.ceil(height/10);
 const tiles=new Uint16Array(cols*rows);
 let left,middle,last;
 const issues=[];
 function push(data,frame){
  if(data.length!==width*height*channels)throw Error('Wrong review frame size');
  if(left&&last===frame-1&&!skip.has(frame)&&!skip.has(last)&&issues.length<100){
   tiles.fill(0);
   let count=0,peak=0,where=0;
   for(let y=0,k=0;y<height;y++){
    const row=Math.floor(y/10)*cols;
    for(let x=0;x<width;x++,k+=channels){
     const change=Math.abs(middle[k]-left[k])+Math.abs(middle[k+1]-left[k+1])+Math.abs(middle[k+2]-left[k+2]);
     if(change<165)continue;
     const outer=Math.abs(data[k]-left[k])+Math.abs(data[k+1]-left[k+1])+Math.abs(data[k+2]-left[k+2]);
     if(outer>38||outer*6>change)continue;
     const t=row+Math.floor(x/10);
     count++;
     if(++tiles[t]>peak){peak=tiles[t];where=t}
    }
   }
   const pct=count/(width*height);
   if(pct>.35||peak>=40&&count>=Math.max(55,width*height*.001)){
    issues.push({frame:last,kind:pct>.35?'Flash':'Pop',percent:+(pct*100).toFixed(2),
     x:Math.min(width-1,(where%cols)*10+5),y:Math.min(height-1,Math.floor(where/cols)*10+5)});
   }
  }
  left=last===frame-1?middle:undefined;middle=data;last=frame;
 }
 return {push,issues};
}
