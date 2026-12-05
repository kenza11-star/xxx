import { exhibit } from './workshop-art.js';
import { itemModel } from './item-art.js';
import { guardian as storyGuardian, guardianGoals, isStory } from '../shared/story.js';
import { climate, isV3, pond } from '../shared/expansion.js';
import { grid, modules, onGrid } from '../shared/workshop.js';
import type { Placement } from '../shared/workshop.js';
import { boundaries, districtFixtures, expansionTerrain, furniture, labChapter, labGate, labWalls, shelterOrigin, shelterParts } from '../shared/layout.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { regions } from '../shared/campaign.js';
import type { Point, RegionId, Station } from '../shared/campaign.js';
import { surveyorPosition } from '../shared/physics.js';

const box=new T.BoxGeometry();
const round=new RoundedBoxGeometry(1,1,1,2,.09);
const lowRound=new RoundedBoxGeometry(1,1,1,1,.07);
const bolt=new T.CylinderGeometry(.5,.5,1,6);
const cylinder=new T.CylinderGeometry(.5,.5,1,20);
const sphere=new T.SphereGeometry(.5,16,10);
const ring=new T.TorusGeometry(.5,.045,7,24);
const reusable=new Set<T.BufferGeometry>([box,round,lowRound,bolt,cylinder,sphere,ring]);
const mat=(color:number,metalness=.15,roughness=.66)=>new T.MeshStandardMaterial({color,metalness,roughness});
const ink=mat(0x22292a,.35);
const iron=mat(0x535b58,.58);
const zinc=mat(0x8f9c96,.68,.45);
const rust=mat(0xa9603b,.26);
const gold=mat(0xe4aa54,.44,.48);
const copper=mat(0xc48152,.67,.42);
const cream=mat(0xd6bd91,.08);
const wine=mat(0xa85d55,.18);
const blue=mat(0x597b83,.27);
const green=mat(0x829555,.06);
const black=mat(0x131b1a,.2);
const glow=new T.MeshStandardMaterial({color:0xf2d49e,emissive:0xf5ad55,emissiveIntensity:1});
const teal=new T.MeshStandardMaterial({color:0x96cfc4,emissive:0x3e9384,emissiveIntensity:.58});
const permanent=new Set<T.Material>([ink,iron,zinc,rust,gold,copper,cream,wine,blue,green,black,glow,teal]);
const pan=mat(0xd2c9ad,.51,.35);
permanent.add(pan);
const textureLoader=new T.TextureLoader();
type Surface={map:T.Texture;normalMap:T.Texture;roughnessMap:T.Texture;aoMap?:T.Texture;metalnessMap?:T.Texture};
const surfaces=new Map<string,Surface>();
function surface(key:string,hd=false):Surface {
  const cache=key+':'+hd;
  const existing=surfaces.get(cache);
  if(existing) return existing;
  const get=(part:string)=>{
    const high=hd&&(part==='diff'||key==='concrete'&&part==='nor_gl');
    const texture=textureLoader.load('/assets/'+key+'-'+part+(high?'-hd':'')+'.webp');
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(key==='concrete'?4.8:7,key==='concrete'?5.4:8);
    texture.anisotropy=4;
    return texture;
  };
  const metal=key==='metal'?get('orm'):undefined;
  const result:Surface={map:get('diff'),normalMap:get('nor_gl'),roughnessMap:metal??get('rough')};
  result.map.colorSpace=T.SRGBColorSpace;
  result.aoMap=metal??get('ao');result.aoMap.channel=0;
  if(metal)result.metalnessMap=metal;
  surfaces.set(cache,result);
  return result;
}
export function mesh(parent:T.Object3D,geo:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,sx=1,sy=1,sz=1) {
  const object=new T.Mesh(geo,material);
  object.position.set(x,y,z);
  object.scale.set(sx,sy,sz);
  object.castShadow=true;
  object.receiveShadow=true;
  parent.add(object);
  return object;
}
const b=(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,h:number,d:number,rounded=false)=>
  mesh(parent,rounded?round:box,m,x,y,z,a,h,d);
const c=(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,d:number,h:number,hex=false)=>
  mesh(parent,hex?bolt:cylinder,m,x,y,z,d,h,d);
function group(parent:T.Object3D,x=0,y=0,z=0,turn=0) {
  const g=new T.Group();
  g.position.set(x,y,z);
  g.rotation.y=turn;
  parent.add(g);
  return g;
}
function label(parent:T.Object3D,head:string,sub:string,x:number,y:number,z:number,w:number,h:number,background='#293331',foreground='#f1d5a1') {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=144;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle=background;ctx.fillRect(0,0,512,144);
  ctx.strokeStyle=foreground;ctx.globalAlpha=.48;ctx.lineWidth=2;ctx.strokeRect(8,8,496,128);
  ctx.globalAlpha=1;ctx.fillStyle=foreground;ctx.font='bold 48px sans-serif';ctx.fillText(head,22,66,470);
  ctx.font='22px monospace';ctx.fillText(sub,24,109,464);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const plate=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  plate.castShadow=false;
  return plate;
}
function tube(parent:T.Object3D,m:T.Material,points:Point[],r=.08) {
  const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  return mesh(parent,new T.TubeGeometry(path,Math.max(12,points.length*6),r,7,false),m,0,0,0);
}
function bars(parent:T.Object3D,m:T.Material,count:number,x:number,y:number,z:number,spacing:number,sx:number,sy:number,sz:number) {
  const batch=new T.InstancedMesh(box,m,count);
  const matrix=new T.Matrix4();
  for(let i=0;i<count;i++) {
    matrix.makeScale(sx,sy,sz);
    matrix.setPosition(x+spacing*i,y,z);
    batch.setMatrixAt(i,matrix);
  }
  batch.castShadow=true;batch.receiveShadow=true;
  parent.add(batch);
}
function doorway(parent:T.Object3D,z:number,title:string,sub:string,m:T.Material) {
  const g=group(parent,0,0,z);
  b(g,ink,0,2,0,4.8,4.4,.64,true);
  b(g,m,0,2,.35,4.45,4.05,.36,true);
  b(g,black,0,1.73,.56,3.35,3.32,.16,true);
  b(g,iron,-.78,1.74,.68,1.47,3.16,.1,true);
  b(g,iron,.78,1.74,.68,1.47,3.16,.1,true);
  b(g,gold,0,.08,.97,3.42,.14,.62,true);
  for(const x of [-1.92,1.92]){
    b(g,zinc,x,1.8,.65,.12,2.68,.19,true);
    b(g,teal,x,2.85,.8,.07,.48,.1,true);
  }
  label(g,title,sub,0,3.68,.57,3,.61);
  return g;
}
function crate(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material) {
  const g=group(parent,x,y,z);
  b(g,m,0,0,0,w,h,d,true);
  for(const px of [-1,1]) {
    b(g,iron,px*w*.39,0,0,.09,h+.04,d+.06);
    for(const pz of [-1,1]) c(g,zinc,px*w*.4,h/2+.02,pz*d*.39,.16,.04,true);
  }
  b(g,ink,0,0,d/2+.015,w*.38,h*.22,.055,true);
  return g;
}
function rail(parent:T.Object3D,x:number,z1:number,z2:number,m:T.Material) {
  b(parent,m,x,.71,(z1+z2)/2,.15,.12,z2-z1,true);
  b(parent,m,x,.35,(z1+z2)/2,.11,.09,z2-z1,true);
  for(let z=z1;z<=z2;z+=2) b(parent,m,x,.37,z,.17,.78,.17,true);
}
function contact(parent:T.Object3D,x:number,y:number,z:number,rx:number,rz:number) {
  const glowPlane=new T.Mesh(new T.PlaneGeometry(rx,rz),contactMaterial());
  glowPlane.rotation.x=-Math.PI/2;
  glowPlane.position.set(x,y+.014,z);
  glowPlane.renderOrder=1;
  parent.add(glowPlane);
}
let softContact:T.MeshBasicMaterial|undefined;
export function contactMaterial() {
  if(softContact) return softContact;
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const ctx=canvas.getContext('2d')!;
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(5,10,10,.54)');gradient.addColorStop(.55,'rgba(5,10,10,.29)');gradient.addColorStop(1,'rgba(5,10,10,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  softContact=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  permanent.add(softContact);
  return softContact;
}
function bakeFloorLight(id:RegionId) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#111419';ctx.fillRect(0,0,128,128);
  const tint=new T.Color(regions[id].tint).lerp(new T.Color(0xffffff),.55).getHexString();
  for(const [x,y,radius] of [[43,50,37],[76,72,29],[101,49,id==='underground'?20:31]]){
    const light=ctx.createRadialGradient(x,y,1,x,y,radius);
    light.addColorStop(0,'#'+tint+'a0');light.addColorStop(1,'#'+tint+'00');
    ctx.fillStyle=light;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  const baked=new T.CanvasTexture(canvas);
  baked.colorSpace=T.SRGBColorSpace;
  return baked;
}
export interface SetPiece {stage:T.Group; animate:(time:number,active:ReadonlySet<string>,vegetation:boolean,particles:boolean)=>void}
function packSceneProps(stage:T.Group,quality:number) {
  const batches=new Map<string,T.Mesh<T.BufferGeometry,T.Material>[]>();
  for(const node of stage.children){
    if(!(node instanceof T.Mesh)||node instanceof T.InstancedMesh||node.children.length||node.userData.animated||Array.isArray(node.material)||node.material.transparent)continue;
    if(node.geometry!==box&&node.geometry!==round&&node.geometry!==sphere)continue;
    const [x,,z]=node.position;
    const key=[node.geometry.id,node.material.id,Math.floor(x/9),Math.floor(z/9),node.castShadow,node.receiveShadow].join('/');
    const batch=batches.get(key);
    if(batch)batch.push(node);else batches.set(key,[node]);
  }
  for(const parts of batches.values()){
    const [first]=parts;
    const geo=first.geometry===round&&quality===0?lowRound:first.geometry;
    if(parts.length<3){for(const part of parts)part.geometry=geo;continue;}
    const instances=new T.InstancedMesh(geo,first.material,parts.length);
    instances.castShadow=first.castShadow;instances.receiveShadow=first.receiveShadow;
    parts.forEach((part,index)=>{
      part.updateMatrix();
      instances.setMatrixAt(index,part.matrix);
      part.removeFromParent();
    });
    instances.computeBoundingSphere();
    stage.add(instances);
  }
}
export function makeScenery(id:RegionId,quality:number,chapter:number,hd=quality>=2):SetPiece {
  const region=regions[id];
  const stage=new T.Group();
  stage.userData.workshopLow=quality<2;
  const animators:((time:number,active:ReadonlySet<string>,vegetation:boolean,particles:boolean)=>void)[]=[];
  const textureKey={workshop:'concrete',bedroom:'wood',kitchen:'metal',garden:'soil',underground:'concrete',digital:'metal'}[id];
  const ground=new T.MeshStandardMaterial({
    color:id==='workshop'?0xc3cbd6:region.ground,roughness:.94,lightMap:bakeFloorLight(id),lightMapIntensity:.42,aoMapIntensity:quality===0?.6:.86,metalness:id==='digital'?.47:.06,
    ...surface(textureKey,hd),...(quality===0?{envMapIntensity:.18,lightMap:null,roughnessMap:null,metalnessMap:null}:{}),normalScale:new T.Vector2(id==='workshop'?.44:.72,id==='workshop'?.44:.72),
  });
  const floor=mesh(stage,new T.PlaneGeometry(48,54),ground,0,-.026,-2);
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  const wall=mat(id==='workshop'?0xb6bec5:region.fog,.04,.88);
  if(id!=='garden'){
    for(const {p,size} of boundaries) b(stage,wall,...p,...size);
    if(id==='workshop'){
      const baseboard=mat(0x83909b,.16,.72);
      for(const {p,size} of boundaries)b(stage,baseboard,p[0],.36,p[2],size[0]+.055,.72,size[2]+.055);
    }else{
      for(let n=-15;n<=15;n+=5) {
        b(stage,iron,n,4.1,-14.96,.28,8.2,.21);
        if(id!=='bedroom') b(stage,ink,n+2.4,1.2,-15,4.48,.95,.22,true);
      }
      b(stage,ink,0,7.4,-14.8,49,.32,.7);
    }
  }
  if(id==='garden') for(const {p,size} of boundaries) {
    const [x,,z]=p,[w,,d]=size;
    // The collision spans the visible, tall hedge, with a low wood rail in front.
    b(stage,green,x,4,z,w,8,d,true);
    b(stage,cream,x,1.15,z,w+.16,.14,d+.16,true);
  }
  for(const [index,{kind,shape}] of furniture[id].entries()) {
    if(id==='workshop'){
      const [x,y,z]=shape.p,[w,h,d]=shape.size;
      exhibit(stage,index===0?'metal_tool_chest':index===3?'metal_office_desk':'plastic_crate_02',[x,y-h/2,z],[w,h,d],Math.PI);
      if(index===3){
        exhibit(stage,'bench_vice_01',[x+.9,y+h/2,z],[1.65,.8,.9],.34,true);
        exhibit(stage,'pipe_wrench',[x-.8,y+h/2,z+.12],[1.5,.2,.5],.17,true);
      }
      contact(stage,x,0,z,w+.55,d+.55);
      continue;
    }
    const [x,y,z]=shape.p,[w,h,d]=shape.size;
    const object=group(stage,x,y,z);
    b(object,kind==='planter'?rust:kind==='stack'?cream:kind==='bridge'?iron:blue,0,0,0,w,h,d,true);
    switch(kind){
      case 'drawers': case 'locker':
        for(const f of [-.29,0,.29]){
          b(object,kind==='locker'?iron:cream,0,f*h,d*.487,w*.91,h*.26,.10,true);
          b(object,ink,0,f*h+.06,d*.51,w*.23,.09,.12,true);
        }
        break;
      case 'planter':
        b(object,ink,0,h*.47,0,w*.83,.065,d*.78,true);
        for(let leaf=0;leaf<6;leaf++){
          const sprout=mesh(object,sphere,green,(leaf-2.5)*w*.12,h*.64,Math.sin(leaf*8)*d*.23,.45,.85,.62);
          sprout.rotation.z=Math.sin(leaf)*.6;
        }
        break;
      default:
        for(let i=0;i<5;i++) b(object,i%2===0?zinc:ink,(i-2)*w*.17,h*.493,0,w*.05,.022,d*.82,true);
    }
    contact(stage,x,0,z,w+.7,d+.6);
  }
  for(const piece of region.solids) {
    const material=id==='garden'?wall:iron;
    if(id==='garden'||id==='digital') b(stage,material,...piece.p,...piece.size,true);
    const [x,y,z]=piece.p,[w,h,d]=piece.size;
    if(id==='garden'||id==='digital'){
      b(stage,id==='garden'?green:teal,x,y+h/2-.025,z,w*.88,.055,d*.89,true);
    }
    contact(stage,x,0,z,w+1.3,d+1.2);
  }

  for(const [i,{p,size,yaw}] of districtFixtures[id].entries()){
    const [w,h,d]=size;
    if(id==='workshop'){
      exhibit(stage,i?'metal_toolbox':'steel_frame_shelves_01',[p[0],p[1]-h/2,p[2]],[w,h,d],Math.PI);
      if(!i)for(const [x,y,model] of [[-1.25,.2,'plastic_crate_02'],[.3,1.2,'metal_toolbox'],[1.15,2.1,'vintage_radio_transceiver']] as const)
        exhibit(stage,model,[p[0]+x,y,p[2]],[1.6,.78,.99],Math.PI,true);
      contact(stage,p[0],0,p[2],w+.65,d+.65);
      continue;
    }
    const fixture=group(stage,...p,yaw??0);
    if(id==='garden'){
      const bark=mat(0x756047,.04,.93);
      b(fixture,bark,0,0,0,w,h,d,true);
      for(let ringNo=0;ringNo<7;ringNo++){
        const logRing=mesh(fixture,ring,cream,w/2+.002,0,0,.21+ringNo*.099,.18+ringNo*.086,.65);
        logRing.rotation.y=Math.PI/2;
      }
      for(let n=0;n<5;n++)b(fixture,n%2?green:bark,(n-2)*.58,h/2+.015,Math.sin(n*2)*.13,.31,.051,.62,true);
    }else if(id==='digital'){
      b(fixture,iron,0,0,0,w,h,d,true);
      const screen=new T.MeshStandardMaterial({color:0x457168,emissive:0x386359,emissiveIntensity:.72,roughness:.38,metalness:.28});
      b(fixture,screen,0,.21,d/2,.86,.7,.049,true);
      for(const x of [-.94,.94])bars(fixture,zinc,4,x-.23,-.45,d/2,.15,.049,.54,.06);
      for(let n=0;n<4;n++){
        const line=mesh(fixture,ring,teal,0,.21,d/2+.078,.16+n*.121,.16+n*.121,.45);
        animators.push(time=>{line.rotation.z=time*(n%2?-.18:.15);});
      }
    }else{
      const metal=id!=='bedroom';
      const shelf=metal?iron:cream;
      b(fixture,ink,0,0,-d*.4,w,h,d*.19,true);
      for(const x of [-w*.46,w*.46])b(fixture,shelf,x,0,0,.14,h,d,true);
      for(let tier=0;tier<3;tier++){
        const y=h*(tier/3-.45);
        b(fixture,shelf,0,y,0,w,.11,d,true);
        const bins=4;
        for(let j=0;j<bins;j++){
          const x=((j+.5)/bins-.5)*w*.84,q=w*.66/bins,boxHeight=h*(.15+(j%3)*.035);
          b(fixture,[rust,blue,cream,zinc][(j+tier)%4],x,y+boxHeight/2+.062,.09,q,boxHeight,d*.67,true);
          b(fixture,ink,x,y+boxHeight*.63+.061,d*.38,q*.55,.042,.045,true);
          if(quality>=1&&tier===1)c(fixture,metal?copper:cream,x,y+boxHeight+.13,d*.1,q*.35,.19);
        }
      }
      if(quality>0)label(fixture,({workshop:'CALIBRATION',bedroom:'DRAWER 02',kitchen:'PANTRY',underground:'ARCHIVE'} as Record<string,string>)[id],i?'SERVICE STOCK':'LOWER BAY',0,h*.35,d*.52,w*.64,.31);
    }
    contact(stage,p[0],0,p[2],w+.65,d+.65);
  }
  if(quality>=1){
    const wear=new T.MeshBasicMaterial({color:id==='garden'?0xc5b49c:0xe3c9a0,transparent:true,opacity:.105,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    const scars=new T.InstancedMesh(box,wear,quality>=2?42:20),m=new T.Matrix4();
    for(let i=0;i<scars.count;i++){
      m.makeRotationY(Math.sin(i*5.23)*Math.PI);
      m.scale(new T.Vector3(.35+Math.sin(i*.41)**2*.66,.005,.012+(i%3)*.012));
      m.setPosition(Math.sin(i*17.33)*16,.009,Math.cos(i*11.7)*13.5);scars.setMatrixAt(i,m);
    }
    stage.add(scars);
  }
  if(isV3(chapter)||isStory(chapter))animators.push((time)=>{
    const sky=climate(chapter,time,id);
    ground.roughness=id==='garden'&&sky.weather==='rain'?.64:.94;
  });
  for(const {p,size} of expansionTerrain[chapter]??[]){
    b(stage,chapter===14?wall:chapter===16?iron:rust,...p,...size,true);
    if(p[1]<1)bars(stage,zinc,5,p[0]-size[0]*.39,p[1]+size[1]/2+.012,p[2],size[0]*.195,.062,.024,size[2]*.84);
  }
  if(chapter===14||chapter===24){
    const water=new T.MeshPhysicalMaterial({color:0x527879,metalness:.54,roughness:.16,clearcoat:.75});
    const basin=mesh(stage,new T.PlaneGeometry(pond.right-pond.left,pond.front-pond.back),water,
      (pond.left+pond.right)/2,.027,(pond.back+pond.front)/2);
    basin.rotation.x=-Math.PI/2;basin.castShadow=false;
    for(let n=0;n<6;n++){
      const reflection=mesh(stage,ring,teal,11.7+n*.66,.046,-6.1-Math.sin(n*8)*1.1,.3,.3,.3);
      reflection.rotation.x=-Math.PI/2;
      animators.push(time=>{const f=(time*.51+n*.15)%1;reflection.scale.setScalar(.18+f*.67);});
    }
    for(const z of [-6.2,-7.8,-9.1])b(stage,glow,-16.6,1.45,z,.16,.17,.32,true);
  }
  if(chapter===16||chapter===25)for(const z of [-1.5,-3.7,-6])b(stage,glow,-14.76,1.82,z,.09,.095,.49,true);
  if(chapter===18||chapter===28){
    for(let col=0;col<=4;col++){
      b(stage,col===3?gold:zinc,grid.x+(col-.5)*grid.step,.011,grid.z+grid.step*1.5,.04,.021,grid.step*4);
      b(stage,col===3?gold:zinc,grid.x+grid.step*1.5,.012,grid.z+(col-.5)*grid.step,grid.step*4,.021,.04);
    }
    label(stage,'BUILD RAIL','SERVICE GRID',-13.6,1.7,-12.52,3.4,.62);
    const line=new T.MeshBasicMaterial({color:0xd6b980});
    for(const x of [2.2,5.6,9])b(stage,line,x,.013,9.5,x===5.6?.031:.054,.013,3.4);
    for(const z of [7.8,11.2])b(stage,line,5.6,.013,z,6.8,.013,.045);
  }
  if(chapter===19||chapter===20||chapter===29){
    if(chapter===19){
      const beacon=mesh(stage,ring,glow,1.5,3.14,-6.3,2.3,2.3,.9);
      beacon.castShadow=false;
      for(const x of [.05,2.95])b(stage,iron,x,1.6,-6.65,.19,3.2,.23,true);
    }
    for(let n=0;n<8;n++)b(stage,copper,10.3+n*.63,.014,7.6,.29,.023,.063);
  }
  if(id==='workshop'){
    const portal=doorway(stage,-12.05,'Service hatch','Workshop exit',blue);
    for(const x of [-12,-5.4,6,12.6]) {
      const window=group(stage,x,5.95,-14.82);
      b(window,ink,0,0,0,5.95,2.6,.28,true);
      b(window,iron,0,0,.16,5.7,2.39,.15,true);
      const lit=new T.MeshBasicMaterial({color:0xdfedff,fog:false});
      for(const pane of [-1.81,0,1.81]) {
        b(window,lit,pane,0,.249,1.7,2.21,.05).castShadow=false;
        b(window,iron,pane,-.2,.286,1.8,.055,.05).castShadow=false;
        b(window,zinc,pane,.17,.29,.059,2.17,.06).castShadow=false;
      }
    }
    const porcelain=new T.MeshStandardMaterial({color:0xdee6f1,roughness:.57,emissive:0xcaddff,emissiveIntensity:.24});
    for(const x of [-8,2,10]){
      b(stage,zinc,x,7.54,-9,3.3,.23,.58,true);
      b(stage,porcelain,x,7.39,-9,2.95,.07,.42,true).castShadow=false;
    }
    b(stage,ink,-2,.018,-1.8,1.72,.053,1.52,true);
    b(stage,copper,-2,.06,-1.8,1.53,.049,1.38,true);
    const indicator=b(stage,teal,-2,.09,-1.06,.71,.061,.13,true);
    indicator.userData.animated=true;
    animators.push((_time,active)=>{indicator.visible=active.has('core');});
    tube(stage,copper,[[-2,.056,-2.55],[-1.6,.04,-3],[.3,.035,-4],[2,.051,-3.9]],.048);
    const trench=group(stage,4.9,0,0);
    b(trench,ink,0,-.004,0,.64,.054,23.5);
    for(let z=-11;z<10;z+=2.75) {
      b(trench,iron,0,.022,z,.59,.04,1.13,true);
      const grate=group(trench,0,.04,z,Math.PI/2);
      bars(grate,ink,6,-.42,0,0,.168,.073,.014,.43);
    }
    for(let i=0;i<4;i++){
      const stripe=b(stage,gold,-4.9+i*.39,.008,-6.85,.2,.029,.48);
      stripe.rotation.y=Math.PI/5;
    }
    exhibit(stage,'old_drill_press',[6,.02,-4.6],[3.5,4.55,2.7],Math.PI);
    exhibit(stage,'industrial_caged_sconce',[-4.9,4.8,-14.27],[.58,1.11,.55],Math.PI,true);
    exhibit(stage,'industrial_caged_sconce',[4.65,4.8,-14.27],[.58,1.11,.55],Math.PI,true);
    const bench=group(stage,-6,0,-5.2);
    b(bench,iron,0,.96,0,5.6,.42,3.2,true);
    for(const x of [-2.4,2.4]) for(const z of [-1.26,1.26]) b(bench,iron,x,.52,z,.32,1.05,.32,true);
    b(bench,ink,0,1.21,0,5.1,.28,2.05,true);
    for(let i=0;i<13;i++) {
      const roller=c(bench,i%3?zinc:iron,-2.4+i*.4,1.39,0,.24,1.91);
      roller.rotation.x=Math.PI/2;
      if(isV3(chapter)||isStory(chapter))animators.push((time,active)=>{roller.rotation.y=time*(active.has('belt-switch')||active.has('story-contact')?5:1.5);});
    }
    rail(stage,-9,-9,-2,iron);
    rail(stage,9.4,-9.5,-2,iron);
    tube(stage,black,[[-11,.02,8],[-7,.03,6],[-5,.04,8],[-3,.05,9],[-1,.03,7],[0,.04,4],[2,.04,2],[3,.05,-2],[4,.6,-4]],.075);
    tube(stage,copper,[[9,.2,-10],[9,.3,-6],[9,1,-3],[9.3,5,-2.9],[10.5,6,-2.9],[16,6,-3.4]],.32);
    for(let i=0;i<3;i++) {
      const pipe=tube(stage,i%2?zinc:iron,[[-17,3.4+i*.52,-13.8],[-12,3.4+i*.52,-13.8],[-9,3.4+i*.52,-13.8],[-7,4.1+i*.52,-13.8],[-3,4.1+i*.52,-13.8],[9,4.1+i*.52,-13.8],[15,4.1+i*.52,-13.8]],.15);
      pipe.castShadow=false;
    }
    const signage=group(stage,-9,0,-10.3,.11);
    b(signage,iron,0,3.2,0,5.4,1.65,.22,true);
    label(signage,'Electronics','Repair and parts',0,3.2,.128,5.1,1.38,'#35465a');
    exhibit(stage,'metal_toolbox',[-8,.03,-.8],[2.55,2,1.9],1.57);
    exhibit(stage,'plastic_crate_02',[7,.005,3],[1.4,.86,2],.04);
    exhibit(stage,'wooden_table_02',[-12,0,1],[4,2.65,3.1],1.57);
    exhibit(stage,'classic_laptop',[-11.4,2.65,1.3],[2.2,1.25,1.66],-.14,true);
    exhibit(stage,'vintage_radio_transceiver',[-12.55,2.65,.1],[1.43,.8,1.05],-.12,true);
    exhibit(stage,'desk_lamp_arm_01',[-13,2.65,2.15],[1.35,1.67,1.4],.38,true);
    exhibit(stage,'metal_tool_chest',[12,.02,-9],[4,3.4,3.5],Math.PI);
    const desk=exhibit(stage,'metal_office_desk',[10.4,.01,.5],[5.2,3.75,2.65]);
    const drawer=desk?.getObjectByName('metal_office_desk_tray_02');
    if(drawer){
      const closed=drawer.position.clone();
      animators.push((_,active)=>{drawer.position.z=T.MathUtils.lerp(drawer.position.z,closed.z+(active.has('bench-latch')?.15:0),.14);});
    }
    exhibit(stage,'plastic_crate_02',[11.4,0,3.11],[1.2,.98,1.1]);
    exhibit(stage,'metal_toolbox',[11.4,1,2.55],[1.2,.65,.65]);
    exhibit(stage,'desk_lamp_arm_01',[11.95,3.76,.52],[2,2.05,1.7],-.36,true);
    exhibit(stage,'vintage_radio_transceiver',[9.7,3.76,.3],[2.2,1.22,1.6],Math.PI,true);
    exhibit(stage,'bench_vice_01',[8.45,3.76,1.31],[1.1,.64,1.1],.34,true);
    exhibit(stage,'painted_wooden_chair_01',[12.95,.01,5.67],[1.7,2.35,1.75],.06);
    exhibit(stage,'potted_plant_02',[11.05,3.76,-.1],[1.45,2.3,1.38],.41,true);
    exhibit(stage,'pipe_wrench',[10.3,3.76,1.17],[.8,.14,.49],-.32,true);
    exhibit(stage,'desk_lamp_arm_01',[-5.1,.015,2.6],[2.4,4.5,2.4],.3,true);
    exhibit(stage,'pipe_wrench',[7.3,.026,7.4],[2.62,.28,.91],-.78,true);
    for(const [x,z,w,d] of [[10.4,.5,5.5,3.3],[12.95,5.67,2.6,2.6],[6,-4.6,4.0,3.0],[-12,1,3.7,4.5]]){
      contact(stage,x,0,z,w,d);
    }
    const bent=(x:number,z:number)=>tube(stage,ink,[[x,.043,z],[x+.6,.047,z-1.3],[x+1.8,.045,z-2.1],[x+2.5,.87,z-2.7],[x+2.55,3.64,z-2.7]],.058);
    bent(8.3,3.45);
    const runner=new T.MeshStandardMaterial({color:0x506070,roughness:.9,metalness:.15,normalMap:surface('metal').normalMap,normalScale:new T.Vector2(.24,.23)});
    b(stage,runner,.2,.006,5.43,2.3,.017,12.6);
    for(const x of [-1.03,1.34])b(stage,iron,x,.015,5.43,.057,.015,12.6);
    const slab=new T.MeshStandardMaterial({color:0x6f8299,roughness:.72,metalness:.12,normalMap:surface('concrete',hd).normalMap,normalScale:new T.Vector2(.35,.35)});
    b(stage,slab,11.7,.004,1.6,6.4,.012,6.2);
    for(const z of [-12.5,-9.45,-6.35]){
      const seam=b(stage,ink,-4,.002,z,22,.006,.026);seam.castShadow=false;
    }
    for(const z of [7.8,-9.4]) {
      bars(stage,gold,14,-2.97,.008,z,.45,.21,.029,.28);
      bars(stage,ink,14,-2.75,.009,z,.45,.21,.03,.28);
    }
    animators.push((time,active)=>{
      portal.children[3].position.x=T.MathUtils.lerp(portal.children[3].position.x,(active.has('breaker')||active.has('story-contact'))?-1.38:-.78,.08);
      portal.children[4].position.x=T.MathUtils.lerp(portal.children[4].position.x,(active.has('breaker')||active.has('story-contact'))?1.38:.78,.08);
    });
  }
  if(id==='bedroom'){
    doorway(stage,-12.05,'AIR RETURN','UNDER THE BASEBOARD',blue);
    const wood=mat(0xb8805b,.06);
    const bed=group(stage,-9,0,-5);
    b(bed,wood,0,3.7,0,7.5,1,15,true);
    b(bed,cream,0,4.7,0,7.7,1.5,14.8,true);
    b(bed,wine,0,4.9,1.6,7.9,1.3,10.8,true);
    for(const x of [-3.15,3.15]) for(const z of [-6.7,6.7]) c(bed,wood,x,1.9,z,.85,4.1);
    b(bed,cream,0,5.63,-5.54,5,.55,2,true);
    const rug=mat(0xb97968,.01,1);
    b(stage,rug,0,-.007,2.4,8,.055,11,true);
    for(let x=-3.5;x<4;x+=.26) {
      b(stage,cream,x,.026,7.98,.09,.019,.4,true);
      b(stage,cream,x,.026,-3.2,.09,.019,.4,true);
    }
    for(const side of [-1,1]){
      tube(stage,wine,[[side*2.4,.015,7],[side*2.5,.025,3],[side*2.75,.025,-2],[side*1.7,.05,-5],[side*1.35,.05,-8]],.07);
    }
    for(let n=0;n<4;n++) {
      const block=b(stage,[wine,blue,green,gold][n],7.5+n*.3,.65+n*.24,-4-n*1.15,1.5,1.5,1.5,true);
      block.rotation.y=n*.31;
      label(block,['A','E','R','S'][n],'BUILDING BLOCK',0,0,.505,.68,.52);
    }
    const rocket=group(stage,9,0,1.2,.2);
    c(rocket,cream,0,2.5,0,1.6,4.1);
    mesh(rocket,sphere,wine,0,4.54,0,1.6,2.3,1.6);
    const port=c(rocket,blue,0,3,.77,.68,.13);port.rotation.x=Math.PI/2;
    for(let i=0;i<3;i++) {
      const fin=group(rocket,0,0,0,i*Math.PI*2/3);
      b(fin,wine,0,.77,.87,.19,1.53,.95,true);
    }
    label(stage,'ON AIR','TESS / TOY BAND 03',-2.9,2.15,-9.7,3.7,.9,'#4b3a4d');
  }
  if(id==='kitchen'){
    doorway(stage,-12.05,'GARDEN VENT','TWIN CONTACTS',iron);
    for(let i=0;i<6;i++){
      const cab=group(stage,i*4-10,0,-14.35);
      b(cab,blue,0,2.2,0,3.94,4.3,1.25,true);
      b(cab,pan,0,4.42,.22,4.03,.38,1.71,true);
      b(cab,zinc,.8,2.9,.67,1.3,.13,.17,true);
    }
    const toaster=group(stage,7,0,-4.15,.28);
    b(toaster,pan,0,1.39,0,3.4,2.7,2.9,true);
    b(toaster,ink,0,.27,0,3.55,.42,3.02,true);
    const knobs=c(toaster,iron,.93,1.05,1.45,.65,.13);knobs.rotation.x=Math.PI/2;
    for(const x of [-.74,.74]){
      b(toaster,black,x,2.74,0,.43,.085,2.18,true);
      const toast=b(toaster,cream,x,2.76,0,.34,1.25,1.76,true);
      animators.push((time)=>{toast.position.y=2.66+Math.max(0,Math.sin(time*1.6+x))*.97;});
    }
    const panSet=group(stage,-7,0,-1.25,.25);
    c(panSet,pan,0,1,0,3.4,1.7);
    c(panSet,ink,0,1.87,0,3.2,.08);
    b(panSet,ink,-2,1.44,0,3.5,.31,.56,true);
    label(stage,'HOT SURFACE','AIR CURRENT / STAND CLEAR',0,1.85,-8,3.47,.7,'#604b3e');
    for(const x of [2,4]){
      b(stage,ink,x,.032,-2,1.57,.065,1.55,true);
      b(stage,copper,x,.069,-2,1.36,.07,1.35,true);
      bars(stage,ink,4,x-.47,.118,-2,.31,.06,.027,1.23);
    }
  }
  if(id==='garden'){
    doorway(stage,-12.05,'STORM DRAIN','SUBLEVEL ACCESS',green);
    const water=new T.MeshPhysicalMaterial({color:0x577b66,roughness:.21,metalness:.42,clearcoat:.8,transparent:true,opacity:.8});
    const creek=mesh(stage,new T.PlaneGeometry(10.5,5.2),water,0,.018,-.15);
    creek.rotation.x=-Math.PI/2;creek.castShadow=false;
    if(chapter===24)animators.push((_time,active)=>{
      water.opacity=active.has('story-sluice')?.44:.8;
      water.roughness=active.has('story-sluice')?.42:.21;
    });
    const rippleMat=new T.MeshBasicMaterial({color:0xd2d5aa,transparent:true,opacity:.28,depthWrite:false});
    for(let i=0;i<9;i++){
      const ripple=mesh(stage,ring,rippleMat,Math.sin(i*20)*4.9,.047,Math.cos(i*15)*2.35,.28,.26,.04);
      ripple.rotation.x=-Math.PI/2;ripple.castShadow=false;
      animators.push(time=>{const phase=(time*.68+i*.38)%1;ripple.scale.set(phase,phase,.048);});
    }
    const stem=mat(0x566d42,.02);
    const leaf=new T.SphereGeometry(.5,7,4);
    const leaves=new T.InstancedMesh(leaf,green,quality>0?104:60);
    const dummy=new T.Object3D();
    const renderLeaves=(time:number)=>{
      for(let i=0;i<leaves.count;i++){
        const bank=i%2?1:-1;
        dummy.position.set(bank*(8.25+Math.sin(i*19)*.95)+Math.sin(time*1.9+i)*.12,.65+(i%7)*.33,Math.sin(i*9)*11.5);
        dummy.scale.set(.21,.76+(i%4)*.29,1.35);
        dummy.rotation.set(-.54+i%3*.62,i*.87,bank*(.5+Math.sin(time*1.3+i)*.13));
        dummy.updateMatrix();
        leaves.setMatrixAt(i,dummy.matrix);
        if(time===0) leaves.setColorAt(i,new T.Color(i%5===0?0xcfd49a:0xa7bc85).multiplyScalar(.71+i%4*.085));
      }
      leaves.instanceMatrix.needsUpdate=true;
    };
    renderLeaves(0);leaves.castShadow=true;stage.add(leaves);
    for(let i=0;i<24;i++){
      const x=(i%2?1:-1)*(10+Math.sin(i*23)*2.5),z=Math.cos(i*44)*15;
      tube(stage,stem,[[x,0,z],[x+.2,1.35,z],[x-.15,3.6+i%3,z],[x+.45,4.4+i%5,z+.33]],.045+i%3*.023);
      if(i%3===0) mesh(stage,sphere,gold,x+.45,4.45+i%5,z+.33,.55,.35,.56);
    }
    for(let i=0;i<3;i++){
      const beetle=group(stage);
      const wingLeft=mesh(beetle,sphere,ink,-.12,.17,0,.26,.26,.51);
      const wingRight=mesh(beetle,sphere,green,.12,.17,0,.26,.26,.51);
      mesh(beetle,sphere,black,0,.14,.24,.25,.22,.24);
      const legs:T.Object3D[]=[];
      for(const side of [-1,1]) for(const z of [-.17,0,.17]) {
        const leg=b(beetle,iron,side*.247,.075,z,.26,.053,.045,true);
        leg.rotation.z=side*-.2;legs.push(leg);
      }
      animators.push(time=>{
        const turn=time*.53+i*2.4;
        beetle.position.set(6.7+Math.cos(turn)*(1.1+i*.16),.03,Math.sin(turn)*2.1+3-i*3.3);
        beetle.rotation.y=Math.atan2(-Math.sin(turn)*1.35,Math.cos(turn)*2.1);
        wingLeft.rotation.z=Math.sin(time*14)*.075;
        wingRight.rotation.z=-wingLeft.rotation.z;
        legs.forEach((leg,index)=>{leg.rotation.y=Math.sin(time*11+index*Math.PI)*.39;});
      });
    }
    const count=quality===0?45:135;
    const vertices=new Float32Array(count*6);
    const rainGeo=new T.BufferGeometry();
    rainGeo.setAttribute('position',new T.BufferAttribute(vertices,3));
    const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xc8dbcc,transparent:true,opacity:.32}));
    rain.frustumCulled=false;stage.add(rain);
    let lastWind=-1;
    animators.push((time,_active,vegetation,particles)=>{
      if(vegetation&&(time<lastWind||time-lastWind>(quality===0?.085:.035))){renderLeaves(time);lastWind=time;}
      rain.visible=particles&&(!(isV3(chapter)||isStory(chapter))||climate(chapter,time,id).weather==='rain');
      if(!rain.visible)return;
      for(let i=0;i<count;i++){
        const y=((i*4.63-time*9)%8+8)%8,x=Math.sin(i*45.9)*12,z=Math.sin(i*91.5)*14;
        vertices.set([x,y,z,x-.11,y+.52,z+.04],i*6);
      }
      rainGeo.attributes.position.needsUpdate=true;
    });
    for(let i=0;i<14;i++) {
      const x=(i%2?1:-1)*(6.4+Math.sin(i*8)*1.25);
      mesh(stage,sphere,wall,x,.26,Math.sin(i*19)*11.6,1.2+(i%3)*.44,.52+i%4*.18,1.16);
    }
  }
  if(id==='underground'){
    doorway(stage,-12.05,'RESEARCH VAULT','SHELTER SYSTEMS / 1968',rust);
    for(let i=0;i<4;i++){
      const x=-8+i*3.4;
      const pod=group(stage,x,0,-8.55);
      c(pod,iron,0,.28,0,2.22,.56);
      c(pod,ink,0,3.12,0,1.97,.38);
      const shell=new T.MeshPhysicalMaterial({color:0x548483,transparent:true,opacity:.39,roughness:.15,metalness:.49,side:T.DoubleSide,depthWrite:false});
      c(pod,shell,0,1.76,0,1.67,2.57);
      c(pod,teal,0,.62,0,1.32,.22);
      mesh(pod,sphere,iron,0,1.35,0,.81,1.4,.87);
      b(pod,black,0,1.74,.13,1.21,.72,.71,true);
      for(const ex of [-.2,.2]) b(pod,teal,ex,1.73,.51,.16,.16,.07);
      label(pod,'STASIS '+(i+1),'LIFE SUPPORT',0,.4,1.14,1.23,.37);
      tube(stage,copper,[[x,.77,-8.6],[x,4.4,-8.6],[x,5.1,-9.2],[x,5.2,-13.5]],.11);
    }
    const guardian=group(stage);
    c(guardian,iron,0,.23,0,1.57,.28);
    b(guardian,ink,0,.51,0,1.42,.62,.89,true);
    b(guardian,rust,0,.78,0,1.15,.33,.92,true);
    b(guardian,glow,0,.53,.461,1.1,.09,.06,true);
    for(const x of [-.76,.76]) b(guardian,black,x,.19,0,.3,.29,1.08,true);
    animators.push((time,active)=>{
      guardian.visible=(!isStory(chapter)||chapter===23)&&chapter!==12&&!active.has('terminal')&&!active.has('rescue-dock')&&!active.has('signal-panel');
      guardian.position.set(...surveyorPosition(time));
      guardian.position.y=.02;
      guardian.rotation.y=Math.atan2(Math.cos(time*.95)*4.3,-Math.sin(time*.95)*2.1);
    });
    const shelter=group(stage,...shelterOrigin);
    for(const {kind,shape} of shelterParts) {
      b(shelter,kind==='post'?zinc:kind==='roof'?blue:kind==='step'?iron:ink,...shape.p,...shape.size,true);
    }
    b(shelter,teal,0,2.51,1.32,2.41,.11,.08,true);
    label(shelter,'RELAY SHELTER','UNIT FABRICATED',0,2.72,1.34,2.38,.38);
    animators.push((_time,active)=>{shelter.visible=active.has('base');});
  }
  if(guardianGoals[chapter]){
    const machine=group(stage);
    const lamp=glow.clone();
    const lampMesh=b(machine,lamp,0,.57,.52,chapter===26?.8:1.25,.12,.13,true);
    if(chapter===26){
      const shell=mesh(machine,sphere,ink,0,.64,0,.6,.56,.62);
      const orbit=new T.Mesh(new T.TorusGeometry(.74,.028,5,28),iron);
      orbit.position.y=.64;orbit.rotation.x=.6;machine.add(orbit);
      mesh(machine,sphere,teal,0,.69,.48,.275,.16,.13);
      animators.push(time=>{orbit.rotation.z=time*.9;shell.rotation.y=time*.75;});
    }else if(chapter===28){
      c(machine,ink,0,.26,0,1.42,.31);
      c(machine,blue,0,.51,0,1.22,.34);
      const brush=c(machine,black,0,.12,.48,.82,.12);
      b(machine,iron,0,.78,-.16,.5,.26,.64,true);
      animators.push(time=>{brush.rotation.y=time*8;});
    }else{
      b(machine,iron,0,.25,0,1.65,.42,1.13,true);
      b(machine,rust,0,.66,0,1.27,.58,.93,true);
      for(const x of [-.74,.74])b(machine,black,x,.17,0,.22,.25,1.21,true);
      for(const x of [-.29,0,.29])b(machine,zinc,x,.98,0,.13,.17,.74,true);
    }
    animators.push((time,active)=>{
      const motion=storyGuardian(chapter,time,active.has(guardianGoals[chapter]));
      machine.visible=!!motion;
      if(!motion)return;
      machine.position.set(...motion.p);
      if(chapter===26)machine.position.y+=Math.sin(time*4)*.12;
      machine.rotation.y=chapter===22?0:Math.sin(motion.phase*Math.PI*2)*.7;
      lamp.color.setHex(motion.active?0xe2a15a:0xa4d5a4);
      lamp.emissive.copy(lamp.color);lamp.emissiveIntensity=motion.active?.6+Math.sin(time*8)*.28:.3;
      lampMesh.scale.y=motion.active?1:.85;
    });
  }
  if(labChapter(chapter)){
    const lab=group(stage);
    const panels=new T.MeshStandardMaterial({color:0x9a9b89,roughness:.71,metalness:.32, ...surface('metal')});
    for(const {p,size} of labWalls){
      b(lab,panels,...p,...size,true);
      b(lab,iron,p[0],.21,p[2],size[0]+.04,.22,size[2]+.05,true);
    }
    const leaf=b(lab,iron,...labGate.p,...labGate.size,true);
    const frame=group(lab,10.8,0,4.5,Math.PI/2);
    b(frame,ink,0,3.67,0,3.3,.36,.62,true);
    for(const x of [-1.58,1.58]){
      b(frame,zinc,x,1.78,0,.19,3.62,.63,true);
      b(frame,glow,x,2.7,.34,.07,.43,.032);
    }
    label(frame,'SIGNAL LAB','AUTHORIZED SERVICE ACCESS',0,3.69,.325,2.65,.48);
    const desk=group(lab,16.9,0,1.95);
    for(let i=0;i<3;i++) {
      const display=group(desk,(i-1)*.61,1.74,.07,Math.PI);
      b(display,ink,0,0,0,.56,.52,.15,true);
      label(display,['19 kHz','RX','LOOP'][i],'UNIT ZERO',0,0,.081,.45,.22,'#3a4d4c');
    }
    const antenna=group(lab,17.2,0,8.75);
    c(antenna,zinc,0,2.12,0,.19,2.05);
    for(let i=0;i<4;i++) {
      const coil=mesh(antenna,ring,i%2?copper:blue,0,1.45+.26*i,0,1.1-.18*i,1.1-.18*i,.6);
      coil.rotation.x=Math.PI/2;
    }
    const aperture=mesh(lab,ring,teal,14.9,2.7,4.1,.85,.85,.6);
    aperture.rotation.y=.4;
    animators.push((time,active)=>{
      leaf.visible=!active.has('lab-fuse');
      aperture.rotation.z=time*.31;
    });
  }
  if(id==='digital'){
    doorway(stage,-12.05,'NETWORK EXIT','DISCONNECT / SAFE MODE',blue);
    for(let i=0;i<19;i++){
      const x=i*.89-8,z=-8+Math.cos(i*2)*1.8;
      b(stage,i%3===0?teal:iron,x,.42+(i%4)*.7,z,.48,.85+(i%4)*1.4,.42,true);
      const line=mesh(stage,box,i%3===0?teal:copper,x,.008,2,.04,.027,11.1);
      line.castShadow=false;
    }
    for(let i=0;i<7;i++){
      const chip=group(stage,i%2?-8.5:8.4,0,i*2.8-9);
      b(chip,ink,0,.79,0,2.1,1.58,1.41,true);
      bars(chip,zinc,5,-1.05,.089,.1,.47,.16,.14,2.24);
      label(chip,'MEM / '+(i+1),'READ ACCESS',0,1.02,.72,1.63,.42,'#253c42');
    }
    for(let j=0;j<3;j++){
      const frame=mesh(stage,ring,j%2?teal:copper,0,4+j*1.45,-12-j,13+j*3,7+j,1);
      animators.push(time=>{frame.rotation.z=Math.sin(time*.29+j)*.19;});
    }
  }
  packSceneProps(stage,quality);
  return {stage,animate:(time,active,vegetation,particles)=>{for(const update of animators)update(time,active,vegetation,particles);}};
}
export function makeStation(site:Station,accent:number) {
  const g=new T.Group();
  const m=site.verb==='collect'||site.verb==='magnet'?gold:iron;
  if(site.verb==='talk') return g;
  if(site.verb==='collect'){
    if(site.id==='bench-cache'){
      const component=itemModel('c');
      component.position.y=.16;
      component.scale.setScalar(.7);
      g.add(component);
    }else{
      c(g,m,0,.26,0,.47,.2,true).rotation.x=.48;
      mesh(g,ring,glow,0,.3,.08,.36,.36,.36);
    }
  } else if(site.verb==='push'){
    crate(g,0,.3,0,1.06,.61,.85,blue);
    for(const x of [-.47,.47]) for(const z of [-.27,.27]) {
      c(g,zinc,x,.09,z,.17,.09).rotation.z=Math.PI/2;
    }
  } else if(site.verb==='carry'){
    b(g,gold,0,.24,0,.64,.43,.51,true);
    b(g,ink,0,.45,0,.66,.11,.51,true);
    b(g,teal,0,.22,.27,.28,.065,.04,true);
  } else if(site.verb==='climb'){
    b(g,iron,0,.24,0,.67,.48,.1,true);
    b(g,gold,0,.38,.07,.58,.08,.11,true);
  } else if(site.verb==='magnet'){
    b(g,ink,0,.04,0,1.23,.09,1.23,true);
    b(g,blue,0,.41,0,1.08,.76,1.05,true);
    for(const x of [-.36,.36]) b(g,copper,x,.43,0,.14,.77,1.09,true);
    b(g,teal,0,.48,.545,.34,.14,.04,true);
  } else if(site.verb==='vehicle'){
    b(g,rust,0,.3,0,1.12,.38,1.72,true);
    for(const x of [-.57,.57]) for(const z of [-.54,.54]) c(g,black,x,.2,z,.5,.26).rotation.z=Math.PI/2;
  } else if(site.verb==='plate') {
    c(g,glow,0,.105,0,.45,.096, true);
  } else if(site.verb==='race'){
    b(g,ink,0,.57,0,.13,1.14,.15,true);
    b(g,wine,0,.95,0,1.13,.56,.13,true);
    bars(g,cream,3,-.37,.96,.074,.33,.14,.3,.01);
  } else {
    b(g,ink,0,.38,0,.82,.76,.73,true);
    b(g,m,0,.7,0,1.04,.24,.85,true);
    b(g,site.verb==='pulse'?glow:teal,0,.83,.02,.56,.05,.38,true);
    b(g,zinc,0,.49,.374,.48,.13,.04,true);
  }
  if(site.secret) g.scale.setScalar(.81);
  const light=new T.MeshBasicMaterial({color:accent,transparent:true,opacity:.62,depthWrite:false});
  if(site.verb==='collect') mesh(g,ring,light,0,.34,0,1.07,1.07,1.07).castShadow=false;
  return g;
}
export function dropScenery(root:T.Object3D) {
  const disposedGeometries=new Set<T.BufferGeometry>();
  const disposedMaterials=new Set<T.Material>();
  root.traverse(object=>{
    if(!(object instanceof T.Mesh||object instanceof T.LineSegments)||object.userData.libraryAsset)return;
    if(!reusable.has(object.geometry)&&!disposedGeometries.has(object.geometry)) {
      disposedGeometries.add(object.geometry);
      object.geometry.dispose();
    }
    for(const material of Array.isArray(object.material)?object.material:[object.material]) {
      if(!permanent.has(material)&&!disposedMaterials.has(material)) {
        const map=(material as T.MeshBasicMaterial).map;
        if(map instanceof T.CanvasTexture) map.dispose();
        const lightMap=(material as T.MeshStandardMaterial).lightMap;
        if(lightMap instanceof T.CanvasTexture) lightMap.dispose();
        disposedMaterials.add(material);
        material.dispose();
      }
    }
    if(object instanceof T.InstancedMesh) object.dispose();
  });
  root.removeFromParent();
}

export function makeModule(piece:Placement) {
  const root=new T.Group(),[x,,z]=onGrid(piece),size=modules[piece.kind].size;
  root.position.set(x,0,z);root.rotation.y=piece.turn*Math.PI/2;
  const color=piece.kind==='storage'?rust:piece.kind==='seat'?cream:piece.kind==='garage'?ink:blue;
  b(root,color,0,size[1]/2,0,size[0],size[1],size[2],true);
  b(root,zinc,0,size[1]*.22,0,size[0]+.035,.09,size[2]+.035,true);
  if(piece.kind==='charger'||piece.kind==='repair'){
    b(root,teal,0,size[1]+.02,0,size[0]*.65,.06,size[2]*.6,true);
    for(const side of [-.35,.35])b(root,iron,side,.18,.3,.1,.34,.1,true);
  }
  if(piece.kind==='storage')b(root,ink,0,.46,size[2]/2,.42,.17,.05,true);
  if(piece.kind==='garage')for(const side of [-.45,.45])b(root,gold,side,.112,0,.051,.034,.96);
  if(piece.kind==='bench')for(let i=0;i<5;i++)c(root,iron,-.43+i*.205,size[1]+.042,0,.09,.075,true);
  return root;
}
