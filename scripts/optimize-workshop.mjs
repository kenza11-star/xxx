import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {MeshoptSimplifier} from 'meshoptimizer';

await MeshoptSimplifier.ready;
const folder='public/assets/workshop';
const manifestPath=join(folder,'manifest.json');
const manifest=JSON.parse(readFileSync(manifestPath));
const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const bytes={5126:4,5125:4,5123:2,5121:1};
const methods={5126:'readFloatLE',5125:'readUInt32LE',5123:'readUInt16LE',5121:'readUInt8'};
for(const [id,entry] of Object.entries(manifest)){
  const source=readFileSync(join(folder,entry[0]));
  const jsonSize=source.readUInt32LE(12);
  const doc=JSON.parse(source.subarray(20,20+jsonSize));
  const original=source.subarray(28+jsonSize);
  const views=[],data=[];
  let end=0,originalFaces=0,newFaces=0;
  const append=(buffer,target)=>{
    const pad=(-end)&3;
    if(pad){data.push(Buffer.alloc(pad));end+=pad;}
    const index=views.length;
    views.push({buffer:0,byteOffset:end,byteLength:buffer.length,...(target?{target}:{})});
    data.push(buffer);end+=buffer.length;
    return index;
  };
  for(const image of doc.images){
    const view=doc.bufferViews[image.bufferView];
    image.bufferView=append(original.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength));
  }
  const read=index=>{
    const accessor=doc.accessors[index],view=doc.bufferViews[accessor.bufferView];
    const step=bytes[accessor.componentType],width=sizes[accessor.type];
    const base=(view.byteOffset??0)+(accessor.byteOffset??0);
    const stride=view.byteStride??width*step;
    const array=accessor.componentType===5126?new Float32Array(accessor.count*width):new Uint32Array(accessor.count*width);
    for(let i=0;i<accessor.count;i++)for(let axis=0;axis<width;axis++)array[i*width+axis]=original[methods[accessor.componentType]](base+i*stride+axis*step);
    return {array,accessor,width};
  };
  const accessors=[];
  for(const primitive of doc.meshes.flatMap(mesh=>mesh.primitives)){
    const index=read(primitive.indices),position=read(primitive.attributes.POSITION);
    const normal=read(primitive.attributes.NORMAL),uv=read(primitive.attributes.TEXCOORD_0);
    const attributes=new Float32Array(position.accessor.count*5);
    for(let i=0;i<position.accessor.count;i++){
      attributes.set(normal.array.subarray(i*3,i*3+3),i*5);
      attributes.set(uv.array.subarray(i*2,i*2+2),i*5+3);
    }
    const target=Math.max(36,3*Math.floor(index.array.length*.35/3));
    const [indices]=index.array.length>90?MeshoptSimplifier.simplifyWithAttributes(index.array,position.array,3,attributes,5,[.35,.35,.35,.12,.12],null,target,.021):[index.array];
    originalFaces+=index.array.length/3;newFaces+=indices.length/3;
    const unique=new Map();
    const compact=indices.map(old=>{
      if(!unique.has(old))unique.set(old,unique.size);
      return unique.get(old);
    });
    const indexData=Buffer.from(compact.buffer);
    accessors.push({bufferView:append(indexData,34963),componentType:5125,count:compact.length,type:'SCALAR'});
    primitive.indices=accessors.length-1;
    for(const [name,value] of Object.entries(primitive.attributes)){
      const {array,accessor,width}=read(value);
      const compact=new Float32Array(unique.size*width);
      for(const [old,next] of unique)compact.set(array.subarray(old*width,(old+1)*width),next*width);
      const buffer=Buffer.from(compact.buffer);
      accessors.push({bufferView:append(buffer,34962),componentType:5126,count:unique.size,type:accessor.type,
        ...(name==='POSITION'?{min:accessor.min,max:accessor.max}:{})});
      primitive.attributes[name]=accessors.length-1;
    }
  }
  const pad=(-end)&3;
  if(pad){data.push(Buffer.alloc(pad));end+=pad;}
  doc.bufferViews=views;doc.accessors=accessors;doc.buffers=[{byteLength:end}];
  const j=Buffer.from(JSON.stringify(doc)),js=Buffer.concat([j,Buffer.alloc((-j.length)&3,32)]);
  const header=Buffer.alloc(20),binary=Buffer.alloc(8);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+js.length+end,8);
  header.writeUInt32LE(js.length,12);header.write('JSON',16);binary.writeUInt32LE(end);binary.write('BIN\0',4);
  const file=Buffer.concat([header,js,binary,...data]);
  const hash=createHash('sha256').update(file).digest('hex'),name=id+'.low.'+hash.slice(0,12)+'.glb';
  writeFileSync(join(folder,name),file);
  entry[3]=[name,hash,file.length];
  console.log(id,originalFaces+' → '+newFaces);
}
writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
