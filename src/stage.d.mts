import type {Group,Scene,Camera,WebGLRenderer} from 'three';
export function makeStage(renderer?:WebGLRenderer):{root:Group;dispose():void;update(scene:Scene,camera:Camera,commands:unknown[],seconds:number,cues:unknown[],background:string):void};
export function createPlayer(canvas:HTMLCanvasElement):{
 loadModels(track:unknown[][],read:(id:string)=>Promise<ArrayBuffer>):Promise<void>;
 paint(track:unknown[][],i:number,time:number,fps:number,mode:string,cuts:number[],cues:unknown[],bg:string,width:number,height:number):void;
 dispose():void
};
