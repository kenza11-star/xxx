import { Box3, Group, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Point } from '../shared/campaign.js';

type BlobRecord=[string,string,number];
type Catalog=Record<string,[...BlobRecord,BlobRecord]>;
const root='/assets/workshop/';
const loader=new GLTFLoader();
const originals=new Map<string,Group>();
const pending=new Map<boolean,Promise<void>>();
let catalog:Promise<Catalog>|undefined;
const primary=['metal_office_desk','metal_tool_chest','steel_frame_shelves_01','old_drill_press','metal_stool_02','metal_toolbox','plastic_crate_02','wooden_table_02','classic_laptop','painted_wooden_chair_01'];
export function prepareWorkshop(low:boolean){
  const requested=pending.get(low);
  if(requested)return requested;
  catalog??=fetch(root+'manifest.json').then(async response=>{
    if(!response.ok)throw new Error('Workshop asset manifest is unavailable.');
    return await response.json() as Catalog;
  });
  const load=catalog.then(async assets=>{
    const get=async(id:string)=>{
      const name=low?assets[id][3][0]:assets[id][0];
      const asset=await loader.loadAsync(root+name);
      originals.set(id+':'+low,asset.scene);
    };
    await Promise.all(primary.map(get));
    window.dispatchEvent(new Event('workshop-art'));
    const secondary=await Promise.allSettled(Object.keys(assets).filter(id=>!primary.includes(id)).map(get));
    if(secondary.some(item=>item.status==='fulfilled'))window.dispatchEvent(new Event('workshop-art'));
  });
  pending.set(low,load);
  return load;
}
export function exhibit(parent:Group,id:string,position:Point,footprint:Point,yaw=0,uniform=false){
  const low=parent.userData.workshopLow===true;
  const source=originals.get(id+':'+low)??originals.get(id+':'+!low);
  if(!source)return;
  const model=source.clone(true),bounds=new Box3().setFromObject(model);
  const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
  const scales=footprint.map((dimension,index)=>dimension/size.getComponent(index));
  if(uniform)scales.fill(Math.min(...scales));
  model.position.set(-center.x*scales[0],-bounds.min.y*scales[1],-center.z*scales[2]);
  model.scale.set(...scales as [number,number,number]);
  model.traverse(node=>{
    if(node instanceof Mesh){node.userData.libraryAsset=true;node.castShadow=true;node.receiveShadow=true;}
  });
  const mount=new Group();
  mount.name=id;mount.position.set(...position);mount.rotation.y=yaw;
  mount.add(model);parent.add(mount);
  return mount;
}
