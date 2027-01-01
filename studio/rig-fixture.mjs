// One skinned triangle with an animated joint and a single corrective morph.
export function rigFixture(external=false){
 const chunks=[],bufferViews=[],accessors=[];
 let offset=0;
 function accessor(values,type,count,integer=false,extra={}){
  const bytes=Buffer.from(new (integer?Uint16Array:Float32Array)(values).buffer);
  chunks.push(bytes);
  const bufferView=bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;
  offset+=bytes.length;
  return accessors.push({bufferView,componentType:integer?5123:5126,type,count,...extra})-1;
 }
 const attributes={POSITION:accessor([-.6,0,0,.6,0,0,0,1,0],'VEC3',3,false,{min:[-.6,0,0],max:[.6,1,0]}),
  JOINTS_0:accessor(Array(12).fill(0),'VEC4',3,true),
  WEIGHTS_0:accessor([1,0,0,0,1,0,0,0,1,0,0,0],'VEC4',3)};
 const morph=accessor([0,0,0,0,0,0,0,.5,0],'VEC3',3,false,{min:[0,0,0],max:[0,.5,0]});
 const input=accessor([0,1],'SCALAR',2,false,{min:[0],max:[1]});
 const output=accessor([0,0,0,1,0,0],'VEC3',2);
 const json={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],
  nodes:[{mesh:0,skin:0},{name:'Shoulder'}],skins:[{joints:[1]}],
  meshes:[{primitives:[{attributes,targets:[{POSITION:morph}]}],weights:[0]}],
  animations:[{name:'Reach',samplers:[{input,output}],channels:[{sampler:0,target:{node:1,path:'translation'}}]}],
  buffers:[{byteLength:offset,...external?{uri:'external.bin'}:{}}],bufferViews,accessors};
 const body=Buffer.from(JSON.stringify(json)),size=Math.ceil(body.length/4)*4;
 const header=Buffer.alloc(20+size+8,32);
 [0x46546c67,2,header.length+offset,size,0x4e4f534a].forEach((x,i)=>header.writeUInt32LE(x,4*i));
 body.copy(header,20);header.writeUInt32LE(offset,20+size);header.writeUInt32LE(0x004e4942,24+size);
 return new Uint8Array(Buffer.concat([header,...chunks])).buffer;
}
