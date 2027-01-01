// A model is a self-contained GLB, never a URL supplied by a shot.
export function modelIds(track){
 const ids=new Set();
 for(const ops of track)for(const row of ops)if(row[0]==='model'){
  if(typeof row[1]!=='string'||!/^[a-f0-9]{64}$/.test(row[1]))throw Error('Invalid model ID');
  ids.add(row[1]);
 }
 if(ids.size>4)throw Error('Use at most four distinct GLBs per shot');
 return [...ids];
}

export function inspectGLB(buffer){
 const fail=message=>{throw Error('GLB: '+message)};
 if(buffer.byteLength<28||buffer.byteLength>24*1024*1024)fail('expected a file up to 24 MiB');
 const view=new DataView(buffer),word=i=>view.getUint32(i,true);
 if(word(0)!==0x46546c67||word(4)!==2||word(8)!==buffer.byteLength||word(16)!==0x4e4f534a)fail('expected a binary glTF 2 file');
 const n=word(12),bin=20+n;
 if(n>2*1024*1024||bin+8>buffer.byteLength||word(bin+4)!==0x004e4942||bin+8+word(bin)!==buffer.byteLength)fail('expected JSON and one embedded buffer');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)),(k,v)=>{
  if(['uri','__proto__','constructor','prototype'].includes(k))fail('external references and reserved keys are unsupported');
  return v;
 });
 if(doc.asset?.version!=='2.0'||doc.buffers?.length!==1||doc.buffers[0].byteLength>word(bin))fail('invalid asset');
 if(doc.extensionsRequired?.some(k=>!['KHR_materials_unlit','KHR_texture_transform','KHR_mesh_quantization'].includes(k)))fail('export without required compression or custom extensions');
 const nodes=doc.nodes??[],accessors=doc.accessors??[],images=doc.images??[];
 if(!doc.scenes?.length||!doc.meshes?.length||nodes.length>1024||accessors.length>4096||images.length>12||(doc.animations?.length||0)>128)fail('asset exceeds model limits');
 let count=0;
 for(const a of accessors){
  if(!Number.isSafeInteger(a.count)||a.count<1||a.count>1000000||(count+=a.count)>5000000)fail('simplify the mesh or animation');
 }
 for(const image of images){
  const v=doc.bufferViews?.[image.bufferView];
  if(!v||!['image/png','image/jpeg'].includes(image.mimeType))fail('embed PNG or JPEG textures');
 }
 const parents=new Set();
 for(const node of nodes)for(const child of node.children||[]){
  if(!Number.isInteger(child)||!nodes[child]||parents.has(child))fail('invalid joint hierarchy');
  parents.add(child);
 }
 const visit=(id,depth)=>{
  if(depth>96)fail('cyclic or deeply nested joint hierarchy');
  for(const child of nodes[id].children||[])visit(child,depth+1);
 };
 nodes.forEach((_,i)=>visit(i,0));
 return doc;
}
