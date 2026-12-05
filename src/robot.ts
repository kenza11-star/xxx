import { rideModel } from './vehicles-view.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { contactMaterial } from './scenery.js';
import type { Player } from '../shared/rules.js';

const shellColors=[0,0x7a4b3b,0x3e6556,0x7c8186];
const faces=[0xeafaff,0xffc984,0x9bffd0,0xe4caff];
const expressionScale=[[1,1],[1.17,.78],[.91,.71],[1.25,1.22],[1.06,.81],[1,.25],[1.14,.56],[.86,.38],[1,.66]];
let source:Awaited<ReturnType<GLTFLoader['loadAsync']>>;
export async function loadRobot() { source=await new GLTFLoader().loadAsync('/assets/robot_reference.glb'); }
const ease=(a:number,b:number,amount:number)=>a+(b-a)*amount;
export class Robot {
  root=new T.Group();
  private model=source.scene.clone(true);
  private bob=this.node('Bodypivot');
  private head=this.node('Headpivot');
  private arms=[this.node('ArmL'),this.node('ArmR')];
  private legs=[this.node('LegL'),this.node('LegR')];
  private eyes=['EyeL','EyeR'].map(name=>this.node(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>);
  private chassis=new T.Group();
  private sensor=new T.Group();
  private activeRide:ReturnType<typeof rideModel>|null=null;
  private rideKind='';
  private finishKey='';
  private bodyMaterials=new Map<T.MeshStandardMaterial,{color:T.Color;roughness:number;metalness:number}>();
  private marker=new T.Group();
  private markerFace!:T.MeshStandardMaterial;
  private cargo=new T.Group();
  private shadow=new T.Mesh(new T.PlaneGeometry(1.55,1.2),contactMaterial());
  private mixer=new T.AnimationMixer(this.model);
  private idle=this.mixer.clipAction(source.animations.find(clip=>clip.name==='Idle')!);
  private phase=0;
  private age=0;
  private drive=0;
  private gaitSpeed=0;
  private runBlend=0;
  private soleTravel=[0,0];
  private soles=[0,0];
  private offsets={headX:0,headZ:0,headY:0,body:0};
  private material:T.MeshStandardMaterial;
  private cartMaterials:T.Material[]=[];
  private cartGeometries:T.BufferGeometry[]=[];

  private node(name:string):T.Object3D {
    let result:T.Object3D|undefined;
    this.model.traverse(node=>{if(node.name.replace(/[^a-z]/gi,'').toLowerCase()===name.toLowerCase()) result=node;});
    if(!result) throw new Error('Missing robot joint: '+name);
    return result;
  }
  constructor(private readonly idleOffset=0) {
    this.root.add(this.chassis,this.model,this.cargo,this.shadow,this.sensor,this.marker);
    this.shadow.rotation.x=-Math.PI/2;
    this.shadow.position.y=.035;
    this.model.scale.setScalar(.69);
    this.material=this.eyes[0].material.clone();
    for(const eye of this.eyes) eye.material=this.material;
    this.model.traverse(node=>{
      if(!(node instanceof T.Mesh))return;
      node.castShadow=true;node.receiveShadow=true;
      if(this.eyes.includes(node)||!(node.material instanceof T.MeshStandardMaterial))return;
      node.material=node.material.clone();
      this.bodyMaterials.set(node.material,{color:node.material.color.clone(),roughness:node.material.roughness,metalness:node.material.metalness});
    });
    this.idle.play();this.idle.time=idleOffset;
    const cart=(geometry:T.BufferGeometry,color:number,x:number,y:number,z:number)=>{
      const mat=new T.MeshStandardMaterial({color,metalness:.29,roughness:.54});
      const part=new T.Mesh(geometry,mat);
      part.position.set(x,y,z);part.castShadow=true;
      this.chassis.add(part);this.cartMaterials.push(mat);this.cartGeometries.push(geometry);
      return part;
    };
    this.cargo.add(cart(new T.BoxGeometry(.59,.38,.48),0xdc9d54,0,.52,.53));
    this.cargo.add(cart(new T.BoxGeometry(.6,.08,.49),0x252b25,0,.72,.53));
    const marker=cart(new T.BoxGeometry(.16,.125,.045),0xf5be7c,.22,.51,.307);
    this.markerFace=marker.material;this.marker.add(marker);
    this.sensor.add(cart(new T.BoxGeometry(.19,.14,.094),0x456866,.19,.55,.22));
    this.sensor.add(cart(new T.BoxGeometry(.15,.04,.022),0xa7c0a9,.19,.57,.272));
    cart(new T.BoxGeometry(1.3,.29,1.92),0xa95f39,0,.33,0);
    cart(new T.BoxGeometry(1.27,.08,.24),0xc9b378,0,.47,.9);
    for(const x of [-.7,.7]) for(const z of [-.61,.61]) {
      cart(new T.CylinderGeometry(.27,.27,.28,13),0x242827,x,.26,z).rotation.z=Math.PI/2;
      cart(new T.CylinderGeometry(.145,.145,.29,8),0x9c896d,x,.26,z).rotation.z=Math.PI/2;
    }
  }
  update(p:Player,dt:number,interpolate=false,title=false,lookYaw?:number,soleOffsets:readonly number[]=[0,0],sharedCargo=false,finish=p.finish??0,paint=p.color,scanner=false) {
    this.age+=dt;
    const blend=1-Math.exp(-dt*11);
    const correction=interpolate?1-Math.exp(-dt*13):1;
    const previousX=this.root.position.x,previousZ=this.root.position.z;
    this.root.position.x=ease(this.root.position.x,p.x,correction);
    this.root.position.y=ease(this.root.position.y,p.y,correction);
    this.root.position.z=ease(this.root.position.z,p.z,correction);
    const desiredYaw=p.yaw;
    const angle=Math.atan2(Math.sin(desiredYaw-this.root.rotation.y),Math.cos(desiredYaw-this.root.rotation.y));
    this.root.rotation.y+=angle*(1-Math.exp(-dt*(title?5:14)));
    const moving=p.motion==='walk'||p.motion==='sprint';
    const traveled=Math.min(Math.hypot(this.root.position.x-previousX,this.root.position.z-previousZ),p.speed*dt*1.5);
    this.gaitSpeed=ease(this.gaitSpeed,moving?p.speed:0,1-Math.exp(-dt*16));
    this.drive=ease(this.drive,moving?Math.min(1,this.gaitSpeed/3):0,blend);
    this.runBlend=ease(this.runBlend,Number(p.motion==='sprint'),1-Math.exp(-dt*7));
    if(p.grounded&&(moving||this.drive>.08))this.phase=(this.phase+traveled*ease(5.2,4.5,this.runBlend))%(Math.PI*2);
    this.idle.setEffectiveWeight((1-this.drive)*.55+.12);
    this.mixer.update(dt);
    const rest=p.actionTime>0&&(p.action==='rest'||p.action==='Rest');
    const land=p.actionTime>0&&p.action==='land';
    const climb=p.actionTime>0&&p.action==='climb';
    const using=p.actionTime>0&&['use','pulse','magnet','build','talk','repair','plate','carry','push','deliver'].includes(p.action);
    const waving=p.actionTime>0&&['Wave','Thanks','Over here','Need help','Ready'].includes(p.action);
    const stride=Math.sin(this.phase);
    const energy=this.drive*ease(.56,.85,this.runBlend);
    const airborne=p.grounded?0:p.motion==='jump'?1:.59;
    this.shadow.visible=p.grounded&&!p.vehicle;
    const driving=p.ride?.seat==='driver'?p.ride.kind:'';
    this.chassis.visible=p.vehicle&&!p.ride;
    if(driving!==this.rideKind){
      this.activeRide?.dispose();this.activeRide=null;this.rideKind=driving;
      if(driving){this.activeRide=rideModel(driving,p.color);this.root.add(this.activeRide.root);}
    }
    this.activeRide?.tint(paint);
    this.activeRide?.update(dt,p.speed,p.grounded);
    const style=p.style,finishKey=[finish,style?.shell,style?.coating].join('/');
    if(this.finishKey!==finishKey){
      this.finishKey=finishKey;
      for(const [material,original] of this.bodyMaterials){
        material.color.copy(original.color);material.roughness=original.roughness;material.metalness=original.metalness;
        const bezel=['Graphite matte polymer','Satin graphite trim','Soft touch black'].includes(material.name);
        if(!bezel)continue;
        if(style?.shell)material.color.lerp(new T.Color(shellColors[style.shell]),.45);
        else if(finish)material.color.lerp(new T.Color(finish===1?0x527371:0x99644a),.43);
        if(style?.coating){
          material.roughness=style.coating===1?.27:.79;
          material.metalness=style.coating===1?.22:.04;
        }
      }
    }
    this.marker.visible=!!style?.badge&&!p.vehicle;
    if(this.marker.visible)this.markerFace.color.setHex(style?.badge===1?0xf5be7c:0x8de3ce);
    this.sensor.visible=scanner;
    this.sensor.position.y=p.vehicle?.44:0;
    this.cargo.visible=p.cargo&&!sharedCargo;
    this.cargo.position.set(0,0,p.ride?.kind==='truck'?-1.14:0);
    this.offsets.body=ease(this.offsets.body,(p.vehicle?p.action==='enter'?Math.max(.02,.48*(1-p.actionTime/.45)):.48:0)-(rest?.16:0)-(land?.105*Math.min(1,p.actionTime/.12):0),blend);
    const gaitBob=(.5-.5*Math.cos(this.phase*2))*energy*.052;
    this.model.position.y=this.offsets.body+gaitBob;
    this.bob.rotation.x=ease(this.bob.rotation.x,moving?.075+energy*.09:0,blend);
    this.bob.rotation.z=ease(this.bob.rotation.z,moving?stride*energy*.07:0,blend);
    this.offsets.headX=ease(this.offsets.headX,rest?.38:using?.13:moving?-.08:0,blend);
    this.offsets.headZ=ease(this.offsets.headZ,title?Math.sin(this.age*.64)*.07:Math.cos(this.phase)*energy*.043,blend);
    const relative=lookYaw===undefined?0:Math.atan2(Math.sin(lookYaw-this.root.rotation.y),Math.cos(lookYaw-this.root.rotation.y));
    this.offsets.headY=ease(this.offsets.headY,Math.max(-.53,Math.min(.53,relative)),blend);
    this.head.rotateY(this.offsets.headY);
    this.head.rotateX(this.offsets.headX);
    this.head.rotateZ(this.offsets.headZ);
    for(let i=0;i<2;i++){
      const side=i===0?1:-1;
      const leg=this.legs[i],arm=this.arms[i];
      leg.rotation.x=ease(leg.rotation.x,side*stride*energy+(i===0?-.46:.3)*airborne+(rest?-.71:0),blend);
      const lift=Math.max(0,side*Math.cos(this.phase));
      const swingHeight=lift*energy;
      const reach=-side*stride*energy*.095;
      if(p.grounded&&moving&&lift<.07&&Math.abs(angle)<.38){
        this.soleTravel[i]=T.MathUtils.clamp(this.soleTravel[i]-traveled*.85,-.175,.18);
      }else this.soleTravel[i]=ease(this.soleTravel[i],reach,1-Math.exp(-dt*23));
      this.soles[i]=ease(this.soles[i],p.grounded&&!p.vehicle?soleOffsets[i]:0,blend);
      leg.position.y=.37+Math.abs(leg.rotation.x)*.027+swingHeight*swingHeight*.19+(this.soles[i]-gaitBob*(1-lift))/.69;
      leg.position.z=this.soleTravel[i];
      const swing=-side*stride*energy*.57-airborne*.33-(using||p.cargo?.65:0)-(climb?.8:0);
      arm.rotation.x=ease(arm.rotation.x,waving&&i===1?-2.25+Math.sin(this.age*17)*.31:swing,blend);
      arm.rotation.z=ease(arm.rotation.z,waving&&i===1?.35:side*.11,blend);
    }
    const display=p.expression|| (p.battery<20?7:rest?6:p.motion==='jump'?3:p.action==='pulse'&&p.actionTime>0?8:waving?1:0);
    const [sx,sy]=expressionScale[display]??expressionScale[0];
    const blinkTime=(this.age+this.idleOffset)%4.25;
    const blink=blinkTime>4.06?1-Math.sin((blinkTime-4.06)/.19*Math.PI)*.94:1;
    for(let i=0;i<this.eyes.length;i++){
      const eye=this.eyes[i];
      eye.scale.set(sx,sy*blink*(display===4&&i===1?.67:1),1);
      eye.rotation.z=display===2||display===5?(i===0?1:-1)*(display===5?.25:-.15):0;
      eye.position.x=(i===0?-.245:.245)+(display===8?Math.sin(this.age*8)*.14:0);
    }
    this.material.emissive.setHex(display===7?0xff7047:faces[p.color]??faces[0]);
    this.material.emissiveIntensity=display===7?.64+Math.sin(this.age*5)*.32:1.15;
  }
  dispose(){
    this.activeRide?.dispose();
    for(const material of this.bodyMaterials.keys())material.dispose();
    this.mixer.stopAllAction();this.mixer.uncacheRoot(this.model);
    this.root.removeFromParent();this.material.dispose();this.shadow.geometry.dispose();
    this.cartMaterials.forEach(m=>m.dispose());this.cartGeometries.forEach(g=>g.dispose());
  }
}
