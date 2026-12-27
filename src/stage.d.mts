import type {Group,Scene,Camera,WebGLRenderer} from 'three';
export function makeStage(renderer?:WebGLRenderer):{root:Group;dispose():void;update(scene:Scene,camera:Camera,commands:unknown[],seconds:number,cues:unknown[],background:string):void};
