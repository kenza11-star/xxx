import { activeScene, guardian, guardianGoals, isStory } from './story.js';
import { climate, isV3 } from './expansion.js';
import { constructionChapter, modules, onGrid } from './workshop.js';
import { pilot, updatePassenger, vehicles } from './vehicles.js';
import type { Momentum } from './vehicles.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { chapters, regions, spawn, stationsFor } from './campaign.js';
import type { Point } from './campaign.js';
import { expansionTerrain, ground, labChapter, labGate, labWalls, regionSolids, shelterOrigin, shelterSolids } from './layout.js';
import type { Solid } from './layout.js';
import { batteryCapacity, disembark, locationChapter, newPlayer } from './rules.js';
import type { Drive, Player, Progress } from './rules.js';

export const fixedStep=1/30;
const bodyGroup=0x00020001;
const surfaceGroup=0x00010002;
const centerHeight=.76;
export function surveyorPosition(time:number):Point {
  return [Math.sin(time*.95)*4.3,.53,-3.4+Math.cos(time*.95)*2.1];
}
export const initPhysics=()=>RAPIER.init();
type Body={ body:RAPIER.RigidBody; collider:RAPIER.Collider; vertical:number; jumpHeld:boolean; jumpBuffer:number; coyote:number; walkX:number; walkZ:number; exposed:number; momentum:Momentum; vehicleId:string };
export class Physics {
  readonly world=new RAPIER.World({x:0,y:-18,z:0});
  private readonly controller=this.world.createCharacterController(.025);
  private readonly bodies=new Map<Player,Body>();
  private loaded=-1;
  private surfaces:RAPIER.Collider[]=[];
  private building:RAPIER.Collider[]=[];
  private gate:RAPIER.Collider|null=null;
  private modules:RAPIER.Collider[]=[];
  private moduleKey='';
  time=0;

  constructor(){
    this.controller.enableSnapToGround(.18);
    this.controller.enableAutostep(.26,.23,false);
    this.world.timestep=fixedStep;
  }
  setChapter(chapter:number) {
    if(this.loaded===chapter) return;
    this.loaded=chapter;
    this.time=0;
    for(const collider of this.surfaces) this.world.removeCollider(collider,false);
    this.surfaces=[];
    for(const collider of this.building) this.world.removeCollider(collider,false);
    this.building=[];
    for(const collider of this.modules)this.world.removeCollider(collider,false);
    this.modules=[];this.moduleKey='';
    if(this.gate){this.world.removeCollider(this.gate,false);this.gate=null;}
    for(const shape of [ground,...regionSolids(chapters[chapter].region),...(expansionTerrain[chapter]??[])]) this.surfaces.push(this.solid(shape));
    if(labChapter(chapter)){
      for(const shape of labWalls)this.surfaces.push(this.solid(shape));
      this.gate=this.solid(labGate);
    }
    for(const [player,body] of this.bodies) {
      this.sync(player,body);
      body.vertical=0;body.walkX=0;body.walkZ=0;body.jumpBuffer=0;body.coyote=0;if(body.vehicleId)body.vehicleId='reset';
      body.exposed=0;
    }
    this.world.step();
  }
  private solid({p,size,yaw=0}:Solid){
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(size[0]/2,size[1]/2,size[2]/2)
      .setTranslation(...p).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}).setCollisionGroups(surfaceGroup));
  }
  syncProgress(progress:Progress) {
    if(constructionChapter(this.loaded)){
      const pieces=progress.workshop?.pieces??[];
      const key=pieces.map(({kind,col,row,turn})=>kind+col+row+turn).join('/');
      if(key!==this.moduleKey){
        this.moduleKey=key;
        for(const collider of this.modules)this.world.removeCollider(collider,false);
        this.modules=pieces.map(piece=>{
          const [x,,z]=onGrid(piece),size=modules[piece.kind].size;
          return this.solid({p:[x,size[1]/2,z],size,yaw:piece.turn*Math.PI/2});
        });
        this.world.step();
      }
    }
    if(this.gate&&progress.activated.includes('lab-fuse')){this.world.removeCollider(this.gate,false);this.gate=null;this.world.step();}
    if(chapters[locationChapter(progress)].region==='underground'&&progress.activated.includes('base')&&!this.building.length) {
      this.building=shelterSolids.map(shape=>this.solid(shape));
      for(const [player,body] of this.bodies){
        const dx=Math.abs(player.x-shelterOrigin[0]),dz=player.z-shelterOrigin[2];
        if(dx>1.81||dz< -1.57||dz>2.44||player.y>.57) continue;
        if(dx<.76&&dz<1.12&&dz> -1.1)player.y=.585;
        else if(dx<.76&&dz>=1.12&&dz<1.58)player.y=Math.max(player.y,.405);
        else if(dx<.76&&dz>=1.58&&dz<2)player.y=Math.max(player.y,.215);
        else player.z=shelterOrigin[2]+2.48;
        this.sync(player,body);body.vertical=0;
      }
      this.world.step();
    }
  }
  private add(player:Player):Body {
    const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(player.x,player.y+centerHeight,player.z));
    const collider=this.world.createCollider(RAPIER.ColliderDesc.capsule(.31,.43).setCollisionGroups(bodyGroup),body);
    const record={body,collider,vertical:0,jumpHeld:false,jumpBuffer:0,coyote:0,walkX:0,walkZ:0,exposed:0,momentum:{vx:0,vz:0,heading:player.yaw,vertical:0},vehicleId:''};
    this.bodies.set(player,record);
    return record;
  }
  remove(player:Player) {
    const record=this.bodies.get(player);
    if(record){this.world.removeRigidBody(record.body);this.bodies.delete(player);}
  }
  private sync(p:Player,record:Body) {
    const pos={x:p.x,y:p.y+centerHeight,z:p.z};
    record.body.setTranslation(pos,false);
    record.body.setNextKinematicTranslation(pos);
  }
  reconcile(p:Player) {
    const record=this.bodies.get(p);
    if(record){this.sync(p,record);record.vertical=0;}
  }
  move(p:Player,input:Drive,progress:Progress,units:readonly Player[]=[p]):string|undefined {
    this.syncProgress(progress);
    const record=this.bodies.get(p)??this.add(p);
    if(updatePassenger(p,units)){
      this.sync(p,record);p.actionTime=Math.max(0,p.actionTime-fixedStep);
      return;
    }
    const vehicleId=p.ride?.id??'';
    if(vehicleId!==record.vehicleId){
      const spec=p.ride?vehicles[p.ride.kind]:undefined;
      const shape=spec?RAPIER.ColliderDesc.cuboid(spec.width,.73,spec.length):RAPIER.ColliderDesc.capsule(.31,.43);
      this.world.removeCollider(record.collider,false);
      record.collider=this.world.createCollider(shape.setCollisionGroups(bodyGroup),record.body);
      record.vehicleId=vehicleId;record.momentum={vx:0,vz:0,heading:p.yaw,vertical:0};
      this.sync(p,record);
    }
    const bodyPosition=record.body.translation();
    if(Math.hypot(bodyPosition.x-p.x,bodyPosition.y-p.y-centerHeight,bodyPosition.z-p.z)>.4) {
      this.sync(p,record);
      record.vertical=0;
    }
    const dt=fixedStep;
    const chapter=locationChapter(progress);
    const region=regions[chapters[chapter].region];
    if(isStory(chapter)&&activeScene(progress.story,chapter,this.time)){
      p.speed=0;p.motion='idle';record.vertical=0;
      this.sync(p,record);return;
    }
    const low=(chapter===5||chapter===17||chapter===26)&&progress.activated.includes('gravity');
    const magnitude=Math.hypot(input.x,input.z);
    const limit=Math.max(1,magnitude);
    const speed=(p.vehicle?(input.sprint?10.1:7.6):(input.sprint?6.6:4.2))*(p.battery<20?.75:1)*(p.cargo?.8:1);
    let x=input.x/limit*speed;
    let z=input.z/limit*speed;
    if(isV3(chapter)&&region===regions.workshop&&p.y>1.35&&Math.abs(p.x+6)<2.55&&Math.abs(p.z+5.2)<1.55)x+=progress.activated.includes('belt-switch')?2.15:.48;
    if(!isV3(chapter)&&region===regions.workshop && Math.abs(p.x+5)<1.6&&Math.abs(p.z+5)<1.15&&p.y>.75) x+=1.4;
    if(region===regions.kitchen && p.z < -4 && p.z > -7 && Math.abs(p.x)<2) {
      x+=Math.sin(this.time*2.3)*1.65;
    }
    if(p.grounded&&record.vertical<0)record.vertical=-1.2;
    record.coyote=p.grounded?.095:Math.max(0,record.coyote-dt);
    record.jumpBuffer=input.jump&&!record.jumpHeld?.12:Math.max(0,record.jumpBuffer-dt);
    if(record.jumpBuffer>0&&record.coyote>0&&!p.vehicle){
      record.vertical=low?7.9:5.95;
      record.jumpBuffer=0;record.coyote=0;
      p.grounded=false;
    }
    record.jumpHeld=input.jump;
    record.vertical-=(low?8.8:18)*dt;
    if(!p.vehicle){
      const blend=1-Math.exp(-dt*(magnitude>.06?28:36));
      record.walkX+=(x-record.walkX)*blend;record.walkZ+=(z-record.walkZ)*blend;
      x=record.walkX;z=record.walkZ;
    }
    if(p.ride){
      const rain=isV3(chapter)&&climate(chapter,this.time,chapters[chapter].region).weather==='rain';
      const ride=pilot(p.ride.kind,record.momentum,p,input,dt,progress.workshop?.gear.includes('suspension'),rain);
      x=ride.x;z=ride.z;record.vertical=ride.y-.3*Number(!ride.airborne&&p.ride.kind!=='board'&&p.ride.kind!=='skiff');
    }
    const wasGrounded=p.grounded;
    this.controller.computeColliderMovement(record.collider,{x:x*dt,y:record.vertical*dt,z:z*dt},
      undefined,bodyGroup);
    const delta=this.controller.computedMovement();
    p.x+=delta.x;
    p.y+=delta.y;
    p.z+=delta.z;
    p.grounded=this.controller.computedGrounded();
    if(record.vertical>0&&delta.y<record.vertical*dt*.5) record.vertical=0;
    if(p.grounded&&record.vertical<0) record.vertical=-1.2;
    p.speed=Math.hypot(delta.x,delta.z)/dt;
    if(p.ride)p.yaw=record.momentum.heading;
    else if(magnitude>.12)p.yaw=Math.atan2(input.x,input.z);
    if(!wasGrounded&&p.grounded) {p.action='land';p.actionTime=.24;}
    p.actionTime=Math.max(0,p.actionTime-dt);
    p.motion=p.vehicle?'drive':!p.grounded?(record.vertical>=0?'jump':'fall'):p.speed>.22?(input.sprint?'sprint':'walk'):'idle';
    const water=region.hazard;
    const wet=water&&!(chapter===24&&progress.activated.includes('story-sluice'))&&p.y<.33&&Math.abs(p.x-water.x)<water.rx&&Math.abs(p.z-water.z)<water.rz;
    const [gx,,gz]=surveyorPosition(this.time);
    const machine=guardian(chapter,this.time,progress.activated.includes(guardianGoals[chapter]));
    const inSweep=machine?.active&&Math.hypot(p.x-machine.p[0],p.z-machine.p[2])<1.28&&Math.abs(p.y-machine.p[1])<.95;
    const nearGuardian=inSweep||(chapter===4||chapter===16&&!progress.activated.includes('signal-panel')||(chapter===10||chapter===23)&&!progress.activated.includes('rescue-dock'))&&Math.hypot(p.x-gx,p.z-gz)<1.35&&p.y<1.15;
    record.exposed=wet||nearGuardian?record.exposed+dt:Math.max(0,record.exposed-dt*2);
    const difficulty=progress.field?.difficulty;
    const drain=progress.field?.mode==='creative'?0:difficulty==='relaxed'?.55:difficulty==='hard'?1.45:1;
    if(record.exposed>.22)p.battery=Math.max(0,p.battery-dt*drain*(wet?52:72)/(1+progress.upgrades*.3));
    if(p.battery===0||p.y< -4){
      if(p.ride)disembark(progress,p,units,false);
      const safe=checkpointPlayer(progress);
      p.x=safe.x;p.y=safe.y;p.z=safe.z;
      p.battery=batteryCapacity(progress);delete p.ride;p.vehicle=false;p.cargo=false;p.race=null;record.vertical=0;record.exposed=0;
      this.sync(p,record);
      return 'Recovered at the last safe checkpoint.';
    }
    record.body.setNextKinematicTranslation({x:p.x,y:p.y+centerHeight,z:p.z});
  }
  step() { this.world.step(); this.time+=fixedStep; }
  dispose() { this.world.free();this.bodies.clear(); }
}
export function checkpointPlayer(progress:Progress):Player {
  const player=newPlayer();
  player.battery=batteryCapacity(progress);
  const chapter=locationChapter(progress);
  const safe=stationsFor(chapter).find(site=>!progress.ending&&site.id===chapters[chapter].steps[progress.step-1]&&site.verb==='talk');
  if(safe){player.x=safe.p[0];player.z=safe.p[2]+.9;}
  if(!progress.ending&&chapter===11&&progress.step>=2){player.x=5.8;player.z=-5.7;}
  if(!progress.ending&&chapter===18&&progress.step>=2){player.x=-11.4;player.z=-4.3;}
  if(!progress.ending&&chapter===25&&progress.step>=2){player.x=9.2;player.z=4.5;}
  if(!progress.ending&&chapter===24&&progress.step>=2){player.x=5.8;player.z=-5.7;}
  if(!progress.ending&&chapter===12&&progress.step>=2){player.x=9.2;player.z=4.5;}
  return player;
}
