import { pond } from './expansion.js';
import type { VehicleKind } from './expansion.js';
import type { Drive, Player } from './rules.js';

export const vehicles={
  kart:{name:'Service kart',max:8.7,force:12,brake:16,steer:6.2,lift:0,width:.62,length:.91},
  truck:{name:'Trail truck',max:6.9,force:8.8,brake:13,steer:4.5,lift:0,width:.74,length:1},
  board:{name:'Hoverboard',max:7.4,force:9.6,brake:8.5,steer:5.6,lift:.22,width:.45,length:.8},
  skiff:{name:'Tin skiff',max:5.5,force:5.1,brake:5.9,steer:3.6,lift:.1,width:.62,length:.92},
  drone:{name:'Survey drone',max:6.8,force:8.6,brake:10,steer:6.6,lift:3.8,width:.68,length:.65},
  aircraft:{name:'Paperwing',max:9.6,force:6.2,brake:7.5,steer:3.3,lift:4.8,width:.85,length:1},
} as const;
export interface Momentum {vx:number;vz:number;heading:number;vertical:number}
const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const approach=(from:number,to:number,limit:number)=>from+Math.max(-limit,Math.min(limit,to-from));
export function pilot(kind:VehicleKind,motion:Momentum,actor:Player,input:Drive,dt:number,grip=false,wet=false) {
  const spec=vehicles[kind],magnitude=Math.min(1,Math.hypot(input.x,input.z));
  const airborne=kind==='drone'||kind==='aircraft';
  const steer=spec.steer*(grip&&!airborne?1.3:1)*(wet&&(kind==='kart'||kind==='truck')?.78:1);
  if(magnitude>.06)motion.heading+=Math.max(-dt*steer,Math.min(dt*steer,angleDelta(Math.atan2(input.x,input.z),motion.heading)));
  const target=magnitude*spec.max*(input.sprint?1.22:1)*(actor.battery<20?.65:1)*(kind==='truck'&&actor.cargo?.82:1);
  const slowing=magnitude<.06||(!airborne&&kind!=='skiff'&&kind!=='board'&&input.jump);
  const response=(slowing?spec.brake:spec.force)*dt;
  motion.vx=approach(motion.vx,slowing?0:Math.sin(motion.heading)*target,response);
  motion.vz=approach(motion.vz,slowing?0:Math.cos(motion.heading)*target,response);
  const floor=kind==='skiff'?.11:kind==='board'?.22:0;
  const height=airborne&&input.jump?spec.lift:floor;
  motion.vertical=approach(motion.vertical,Math.max(-2.7,Math.min(2.9,(height-actor.y)*4.2)),7.5*dt);
  let x=motion.vx,z=motion.vz;
  if(kind==='skiff'){
    x=(Math.max(pond.left+.25,Math.min(pond.right-.25,actor.x+x*dt))-actor.x)/dt;
    z=(Math.max(pond.back+.25,Math.min(pond.front-.12,actor.z+z*dt))-actor.z)/dt;
  }
  return {x,z,y:motion.vertical,airborne};
}
export function updatePassenger(actor:Player,units:readonly Player[]) {
  if(actor.ride?.seat!=='passenger')return false;
  const pilot=units.find(unit=>unit!==actor&&unit.online&&unit.ride?.seat==='driver'&&unit.ride.id===actor.ride?.id);
  if(!pilot){
    delete actor.ride;actor.vehicle=false;actor.race=null;
    return false;
  }
  actor.x=pilot.x+Math.sin(pilot.yaw+.95)*.46;
  actor.z=pilot.z+Math.cos(pilot.yaw+.95)*.46;
  actor.y=pilot.y;
  actor.yaw=pilot.yaw;actor.speed=pilot.speed;actor.grounded=pilot.grounded;actor.motion='drive';
  return true;
}
