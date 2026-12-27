export function paintFrame(ctx:CanvasRenderingContext2D,commands:unknown[],w:number,h:number,bg:string,images?:Record<string,HTMLImageElement>,surface?:(w:number,h:number)=>HTMLCanvasElement):void;
export function takeAssets(track:unknown[][]):string[];
export function validateFrame(commands:unknown):unknown[];
