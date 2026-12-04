import type { Point, RegionId, Station, Verb } from './campaign.js';

export const v3Start=13,v3End=19;
export const isV3=(chapter:number)=>chapter>=v3Start&&chapter<=v3End;
export const v3Route=[13,14,15,16,17,18,19] as const;
export const newMissions=[
  {title:'Mechanical Rush',region:'workshop',steps:['pip','core','belt-switch','belt-service'],hints:['Speak to PIP beside the service lane.','Use Magnet on the iron core.','Climb the service stairs and activate the conveyor switch.','Cross the moving belt and open the service hatch.']},
  {title:'Garden Expedition',region:'garden',steps:['fern','gauge','cave-lens','pond-beacon'],hints:['Speak to FERN at the edge of the channel.','Jump the stepping stones on the left and read the tide gauge.','Recover a survey lens inside the rock passage.','Take the skiff out to the pond beacon.']},
  {title:'Lost Cargo',region:'bedroom',steps:['cargo-tess','cargo-load','garage-unload'],hints:['Ask TESS about the missing cargo.','Drive the trail truck to the loading hook.','Deliver the equipment to the garage crane.']},
  {title:'Signal Below',region:'underground',steps:['signal-ash','signal-panel','lab-fuse','signal-record'],hints:['Speak to ASH at the entrance.','Power the old signal panel.','Move the amplifier core into the hidden gate.','Read the service record in the hidden laboratory.']},
  {title:'Digital Distortion',region:'digital',steps:['echo','gravity','orbit-sensor','grid-exit'],hints:['Speak to the echo.','Pulse the gravity register.','Use the low-gravity route to reach the orbit sensor.','Open the circuit exit.']},
  {title:'Home Builders',region:'kitchen',steps:['builders-tess','builders-work','builders-charge','builders-pass'],hints:['Talk to TESS near the entry.','Register the workbench beside the construction grid.','Craft an Energy Module, then place a charger on the grid.','Use the service lift when the new base is ready.']},
  {title:'Sky Journey',region:'workshop',steps:['launch-brief','craft-airframe','sky-gate','sky-final'],hints:['Ask PIP how to repair the aircraft.','Craft a Flight Coupler at the bench, then connect it at the launch stand.','Pilot the aircraft through the raised signal gate.','Land and use the flight recorder to finish the expedition.']},
] as const;
export const missionDetails:Record<number,readonly string[]>={
  13:['Move up the striped lane to PIP.','The core is in the blue and orange crate left of the lane.','Use the two steps at the near end of the conveyor. The switch is on the left side of the rollers.','Walk or jump off the conveyor and follow the cable to the main hatch.'],
  14:['FERN is on the bank just before the stepping stones.','Climb the root grips or jump between the stones. Interact on the highest one.','Go around the pond toward the left rock wall. Follow the lit passage to its far end.','The skiff is at the east bank. Board it and steer toward the orange buoy in the center.'],
  15:['Look for TESS beside the rug.','The truck is parked right of the entrance. Use it, then drive to the hook beside the toy blocks.','Stay in the truck and bring the loaded cargo back to the marked garage.'],
  16:['ASH is on the right of the entry lane.','Stay left of the surveyor and pulse the old control panel.','Pull the amplifier core near the east gate with Magnet.','Cross the opened gate and read the equipment record by the lab desk.'],
  17:['ECHO is just beyond the entrance.','Flip the register in the right lane before the tall platforms.','Jump to the first left platform, then to the upper sensor.','Drop to the far side and pulse the exit terminal.'],
  18:['TESS is near the entrance.','Register the orange bench on the west side. Open the Workshop panel to use its recipes.','Craft and equip Energy Module, then choose a grid tile and place a Charger. Touch the charge beacon beside the bench.','Use the console beside the rear wall to return to the workshop.'],
  19:['PIP is beside the striped lane.','Open the Workshop panel near the bench to craft Flight Coupler. Use the repair console by the aircraft.','Enter the repaired aircraft. Hold Jump to climb and steer toward the elevated gate. Release Jump to descend.','Exit the vehicle at low altitude, then use the recorder by the rear wall.'],
};
const station=(id:string,label:string,x:number,z:number,verb:Verb,text?:string,y=0):Station=>({id,label,p:[x,y,z],verb,text});
const loot=(id:string,label:string,x:number,z:number,secret=false):Station=>({...station(id,label,x,z,'collect',undefined),reward:2,secret});
export const expansionSites:Record<number,Station[]>={
  13:[
    station('belt-switch','Conveyor switch',-7.2,-4.8,'pulse','Conveyor brakes released. The old service hatch can open now.',1.51),
    station('belt-service','Service hatch',0,-11,'use','A warm draft from the service duct leads outside.'),
    station('v3-kart','Service kart',10.5,6.1,'vehicle'), station('v3-circuit','Workshop Circuit',12,8.3,'race'),
    loot('v3-fasteners','Box of odd fasteners',-15,8,true),
  ],
  14:[
    station('cave-lens','Survey lens',-15.3,-7.2,'collect','A scratched survey lens shows an old route into the house.'),
    station('v3-skiff','Tin skiff',10.7,-5.6,'vehicle'),station('pond-beacon','Pond beacon',14.2,-7.3,'pulse','The beacon relays a missing cargo report from the bedroom.'),
    station('v3-regatta','Pond Regatta',9.8,-5.4,'race'),station('v3-treasure','Cave Treasure Hunt',-11,6,'race'),
    loot('v3-cave-cache','Washer cache',-14.6,-8.3,true),
  ],
  15:[
    {...station('cargo-tess','TESS-02',-1,5,'talk','The motor is too heavy to carry. Take the trail truck and use the loading hook.'),routine:[[-1,0,5],[-2.3,0,3.8],[-1.4,0,3.1]]},
    station('v3-truck','Trail truck',9.2,6.1,'vehicle'),station('cargo-load','Loading hook',9.1,-.4,'use','Cargo secured in the truck bed.'),
    station('garage-unload','Garage crane',14,8.5,'use','Equipment delivered. There is a foundation access route under the toy garage.'),
    station('v3-board','Hoverboard',-16.9,6.1,'vehicle'),station('v3-offroad','Toybox Time Trial',11.5,7.2,'race'),
    station('v3-hover-run','Glide Run',-16.55,3,'race'),loot('v3-toy-cache','Lost toy gears',14,-10,true),
  ],
  16:[
    station('signal-ash','ASH-04',2,5,'talk','The lights below respond to the old panel. Watch the surveyor while you reach it.'),
    station('signal-panel','Old signal panel',-3,-2,'pulse','The east gate has power. Fit the amplifier core.'),
    {...station('lab-fuse','Amplifier core',8,3,'magnet','The core seats and the laboratory gate opens.'),moveTo:[10,0,4]},
    station('signal-record','Lab service record',15,4.3,'use','The maintenance record ends with a corrupted transmission. I can open the digital route.'),
    loot('v3-lab-cache','Spare circuit board',16.4,7.6,true),
  ],
  17:[
    station('orbit-sensor','Orbit sensor',-2.5,-4.4,'pulse','Distortion within tolerance. The kitchen circuit is responding.',2.45),
    station('grid-exit','Circuit exit',0,-11,'use','The decoded route identifies a safe corner for a base.'),
    station('v3-drone','Survey drone',9.2,5.5,'vehicle'),station('v3-aerial','Drone Slalom',10.9,5.7,'race'),
    loot('v3-memory-key','Memory fragment',14,-8,true),
  ],
  18:[
    {...station('builders-tess','TESS-02',-2,6,'talk','We can build on the rail grid. Register the bench, then make a charger that the whole squad can use.'),routine:[[-2,0,6],[-3.1,0,4.3],[-4.2,0,4.7]]},
    station('builders-work','Construction workbench',-12,-4.7,'use','Bench linked. Equipment recipes and construction controls are available here.'),
    station('builders-charge','Base power beacon',-11,-4.2,'pulse','The base holds a steady charge. You can use the service lift.'),
    station('builders-pass','Service lift',0,-11,'use','The workshop roof receiver has sent a takeoff slot.'),
    station('v3-football','Football pitch',5.6,9.3,'use'),station('v3-circuit-puzzle','Circuit Sprint',-9.4,5.3,'race'),
    loot('v3-kitchen-cache','Drawer of spare fittings',-16,-6,true),
  ],
  19:[
    station('launch-brief','PIP-07',1,5,'talk','The little plane needs a Flight Coupler. Repair it, then climb toward the raised signal gate.'),
    station('sky-workbench','Aircraft workbench',10.4,4.2,'use','Flight recipes are available in the Workshop panel.'),
    station('craft-airframe','Launch repair stand',11.6,6.1,'use','The Flight Coupler is seated. The aircraft is ready.'),
    station('v3-aircraft','Paperwing',14.4,6.8,'vehicle'),
    station('sky-gate','Raised signal gate',1.5,-6.3,'pulse','Signal recorded. Return to the floor and land by the flight recorder.',2.9),
    station('sky-final','Flight recorder',2,-10.2,'choose'),
    station('v3-parkour','Belt Relay',-5.9,.3,'race'),
  ],
};
export const raceV3:Record<string,readonly Point[]>={
  'v3-circuit':[[10.5,0,10],[3.8,0,11],[-5.5,0,10],[-5.1,0,5],[2.8,0,1.4],[10.8,0,6.1]],
  'v3-offroad':[[12.5,0,10],[15.6,0,5],[14,0,1],[11,0,-1.7],[11,0,4]],
  'v3-regatta':[[11.5,0,-6.1],[14.2,0,-6.1],[16.2,0,-7.7],[12.4,0,-8.8],[10.9,0,-6.2]],
  'v3-aerial':[[11,1.4,3.7],[12,2.2,-1],[15,2.5,-5],[12,2,2],[9,1.1,5]],
  'v3-hover-run':[[-16.55,0,2],[-16.7,0,-1],[-16.5,0,-5],[-16.55,0,5.6]],
  'v3-circuit-puzzle':[[-10,0,3.9],[-10,0,-1],[-7,0,-6],[-8.9,0,-9]],
  'v3-treasure':[[-12,0,4],[-16,0,1],[-15.3,0,-5.7],[-15.4,0,-9.1],[-9.2,0,-6.8]],
  'v3-parkour':[[-6,0,-1.6],[-6,.48,-2.7],[-6,.9,-3.7],[-7.2,1.51,-4.8],[-3.5,0,-6]],
};
export type VehicleKind='kart'|'truck'|'board'|'skiff'|'drone'|'aircraft';
export const vehicleDocks:Record<string,VehicleKind>={'v3-kart':'kart','v3-truck':'truck','v3-board':'board','v3-skiff':'skiff','v3-drone':'drone','v3-aircraft':'aircraft'};
export const pond={left:10.2,right:17,back:-9.3,front:-5.45};
export const rideObjectives=['cargo-load','garage-unload','pond-beacon','sky-gate'];
export const courseVehicle:Record<string,VehicleKind>={'v3-circuit':'kart','v3-offroad':'truck','v3-regatta':'skiff','v3-aerial':'drone','v3-hover-run':'board'};

export function climate(chapter:number,time:number,region:RegionId) {
  const phase=((time+chapter*9)%150)/150;
  const daylight=.34+.66*Math.max(0,Math.cos(phase*Math.PI*2));
  const weather=region==='garden'?(Math.floor((time+19)/44)%4===1?'rain':Math.floor((time+19)/44)%4===2?'mist':'clear'):'clear';
  const period=Math.floor(time/38);
  const eventSeed=Math.imul(0x165667b1,chapter+1)^Math.imul(2246822519,period+1);
  return {daylight,weather,phase,event:isV3(chapter)&&period>0&&((eventSeed^(eventSeed>>>15))>>>0)%4<2};
}
export const weatherCache=(chapter:number):Station=>station('weather-'+chapter,'Signal cache',-10.5,10.3,'collect','The cache leaves behind an extra circuit.');
