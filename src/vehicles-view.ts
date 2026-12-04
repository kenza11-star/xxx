import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { VehicleKind } from '../shared/expansion.js';

const body=new RoundedBoxGeometry(1,1,1,1,.1);
const tire=new T.CylinderGeometry(.5,.5,1,16);
const paintColors=[0xc48558,0x789a9b,0x9d9f69,0x837a97];
export function rideModel(kind:VehicleKind,paint=0) {
  const root=new T.Group();
  const hull=new T.MeshStandardMaterial({color:paintColors[paint%4],metalness:.44,roughness:.44});
  const trim=new T.MeshStandardMaterial({color:0x454547,metalness:.53,roughness:.56});
  const accent=new T.MeshStandardMaterial({color:0xd7a761,metalness:.55,roughness:.49});
  const rollers:T.Group[]=[];
  const add=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,parent:T.Object3D=root,geo:T.BufferGeometry=body)=>{
    const object=new T.Mesh(geo,m);
    object.position.set(x,y,z);object.scale.set(w,h,d);
    object.castShadow=true;object.receiveShadow=true;parent.add(object);
    return object;
  };
  if(kind==='kart'||kind==='truck'){
    const truck=kind==='truck',scale=truck?.67:.55;
    add(hull,0,.38,0,truck?1.45:1.26,.35,truck?2.08:1.88);
    add(trim,0,.54,.11,.75,.15,.81);
    add(accent,0,.33,.97,.92,.19,.2);
    if(truck)add(trim,0,.59,-.63,1.23,.21,.66);
    for(const x of [-.68,.68])for(const z of [-.63,.63]){
      const carrier=new T.Group();
      carrier.position.set(x,scale*.5,z);rollers.push(carrier);root.add(carrier);
      const wheel=add(trim,0,0,0,scale,.28,scale,carrier,tire);wheel.rotation.z=Math.PI/2;
      const hub=add(accent,Math.sign(x)*.15,0,0,.26,.05,.26,carrier,tire);hub.rotation.z=Math.PI/2;
    }
  }else if(kind==='board'){
    add(hull,0,.15,0,.73,.19,1.63);add(trim,0,.242,.05,.51,.04,1.21);
    for(const z of [-.46,.46])add(accent,0,.105,z,.59,.13,.37);
  }else if(kind==='skiff'){
    add(hull,0,.19,0,1.27,.34,1.81);
    for(const x of [-.55,.55])add(trim,x,.41,0,.15,.24,1.69);
    add(accent,0,.32,.89,.67,.24,.34);add(trim,0,.3,-.27,.95,.17,.21);
  }else{
    const drone=kind==='drone';
    add(hull,0,.3,0,drone?1: .62,.34,drone?1:1.96);
    add(trim,0,.515,.16,.48,.25,.48);
    if(drone){
      for(const x of [-.7,.7])for(const z of [-.65,.65]){
        add(accent,x*.56,.28,z*.52,.19,.15,.74).rotation.y=Math.sign(x*z)*.53;
        const rotor=new T.Group();rotor.position.set(x,.46,z);root.add(rotor);rollers.push(rotor);
        add(trim,0,0,0,.51,.049,.088,rotor);add(trim,0,0,0,.09,.051,.52,rotor);
      }
    }else{
      add(accent,0,.33,.12,1.95,.098,.57);add(hull,0,.4,-.8,.83,.082,.32);
      add(accent,0,.51,-.79,.083,.37,.24);
      const propeller=new T.Group();propeller.position.set(0,.38,1.03);root.add(propeller);rollers.push(propeller);
      add(trim,0,0,0,.09,.69,.08,propeller);
    }
  }
  return {
    root,
    update(dt:number,speed:number,grounded:boolean){
      if(kind==='kart'||kind==='truck'){
        for(const wheel of rollers){
          wheel.rotation.x-=speed*dt*3.4;
          wheel.position.y=T.MathUtils.lerp(wheel.position.y,grounded?(kind==='truck'?.32:.27):.22,Math.min(1,dt*15));
        }
        root.rotation.x=T.MathUtils.lerp(root.rotation.x,grounded?-Math.min(.045,speed*.005):.07,dt*7);
      }else if(kind==='drone')for(const rotor of rollers)rotor.rotation.y+=dt*(14+speed*2);
      else if(kind==='aircraft')rollers[0].rotation.z+=dt*(12+speed*2);
    },
    tint(index:number){hull.color.setHex(paintColors[index%4]);},
    dispose(){root.removeFromParent();hull.dispose();trim.dispose();accent.dispose();},
  };
}
