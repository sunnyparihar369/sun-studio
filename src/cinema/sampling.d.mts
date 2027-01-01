export function compactTrack<T extends unknown[][]>(track:T):T;
export function drawTemporal2D(ctx:CanvasRenderingContext2D,track:unknown[][],i:number,seconds:number,fps:number,mode:string,cuts:number[],paint:(ctx:CanvasRenderingContext2D,ops:unknown[])=>void,buffer:HTMLCanvasElement):void;
