import assert from 'node:assert/strict';
import test from 'node:test';
import {toProgram} from '../scripts/geometry.mjs';

function fixture(overrides={}){
 const values=new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,1, 0,0,0, 2,0,0]);
 const bin=Buffer.from(values.buffer);
 const data={
  asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:bin.length}],
  bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:8},{buffer:0,byteOffset:44,byteLength:24}],
  accessors:[
   {bufferView:0,componentType:5126,type:'VEC3',count:3,min:[0,0,0],max:[1,1,0]},
   {bufferView:1,componentType:5126,type:'SCALAR',count:2,min:[0],max:[1]},
   {bufferView:2,componentType:5126,type:'VEC3',count:2}],
  animations:[{samplers:[{input:1,output:2}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}],
  ...overrides};
 let str=JSON.stringify(data);
 while(str.length%4)str+=' ';
 const header=Buffer.alloc(20),chunk=Buffer.alloc(8);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+str.length+bin.length,8);
 header.writeUInt32LE(str.length,12);header.write('JSON',16);
 chunk.writeUInt32LE(bin.length);chunk.write('BIN\0',4);
 return Buffer.concat([header,Buffer.from(str),chunk,bin]);
}
test('animated GLB produces three distinct editable mesh poses in absolute time',async()=>{
 const shot=await toProgram(fixture(),3);
 for(const pose of ['[[0,0,0],[1,0,0],[0,1,0]]','[[1,0,0],[2,0,0],[1,1,0]]','[[2,0,0],[3,0,0],[2,1,0]]'])assert.ok(shot.includes(pose),shot);
 assert.doesNotMatch(shot,/take\(|http/);
 assert.match(await toProgram(fixture({animations:[]})),/t\*PI\*2/);
});
test('geometry experiment refuses textures and nonembedded data',async()=>{
 await assert.rejects(toProgram(fixture({images:[{uri:'asset.png'}]})),/solid colors/);
 await assert.rejects(toProgram(fixture({buffers:[{uri:'asset.bin'}]})),/embedded/);
});
