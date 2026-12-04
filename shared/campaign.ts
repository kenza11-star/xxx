import { isStory, storyChapters, storyMissions, storySites, storySources } from './story.js';
import { expansionSites, isV3, newMissions, raceV3, v3Route } from './expansion.js';
export type RegionId = 'workshop' | 'bedroom' | 'kitchen' | 'garden' | 'underground' | 'digital';
export type Point = readonly [number, number, number];
export type Verb = 'talk' | 'use' | 'magnet' | 'pulse' | 'plate' | 'collect' | 'choose' | 'race' | 'build' | 'vehicle' | 'repair' | 'climb' | 'rest' | 'push' | 'carry' | 'deliver';
export interface Station {
  id: string;
  label: string;
  p: Point;
  verb: Verb;
  text?: string;
  reward?: number;
  secret?: boolean;
  moveTo?: Point;
  routine?: readonly Point[];
  response?: string;
}
export interface Region {
  name: string;
  subtitle: string;
  tag: string;
  tint: number;
  fog: number;
  ground: number;
  stations: Station[];
  solids: { p: Point; size: Point }[];
  hazard?: { x: number; z: number; rx: number; rz: number };
}
const s = (id: string, label: string, x: number, z: number, verb: Verb, text?: string, y = 0): Station => ({ id, label, p:[x,y,z], verb, text });
const solid = (x:number,y:number,z:number,w:number,h:number,d:number) => ({p:[x,y,z] as Point,size:[w,h,d] as Point});
export const spawn: Point = [0,0,9];
export const regions: Record<RegionId, Region> = {
  workshop: {
    name:'The Workshop', subtitle:'A light in the machine', tag:'SERVICE FLOOR',
    tint:0xe5ab62, fog:0x454543, ground:0x969183,
    stations:[
      s('pip','PIP-07',1,5,'talk','You’re awake. Pull the iron core onto the contacts and the old exit will have power again.'),
      {...s('core','Iron core',-3.8,2,'magnet','The iron core locks into the copper contacts.'),moveTo:[-2,0,-1.8]},
      s('breaker','Service breaker',2,-4,'pulse','Current is steady. I’m opening the service hatch.'),
      s('hatch','Service hatch',0,-11,'use','Beyond the wall, a radio repeats the same three notes.'),
      {...s('w-scrap','Discarded fasteners',6,5,'collect'),reward:3},
      {...s('w-secret','Archive · First Light',-8,-8,'collect','Log 01. Seven units woke when the engineer left.'),secret:true},
      s('w-rest','Charging dock',6,-7,'rest','Battery replenished.'),
      s('w-race','Bench trials',-7,6,'race'),
      {...s('w-side-scrap','Socket set',-13,5.85,'collect',undefined,1.14),reward:3},
      {...s('w-push','Transit crate',4.8,6.3,'push','The crate rolls clear, revealing spare fasteners.'),moveTo:[6.6,0,7.2],reward:2},
      s('w-cell','Spare battery',-5.4,2.6,'carry','Take this battery to the charging dock on the far side.'),
      {...s('w-deliver','Battery socket',6,-8.5,'deliver','Battery seated. The dock releases 3 scrap and tops up your charge.'),reward:3},
    ],
    solids:[solid(-5,0.45,-5,3,.9,2),solid(6,1.7,-3,2.4,3.4,4),solid(-8,1,-1,2,2,3),solid(7,.4,3,1.4,.8,2)],
  },
  bedroom: {
    name:'The Bedroom', subtitle:'The signal beneath the bed', tag:'SOFT COUNTRY',
    tint:0xf6a798,fog:0x6a5260,ground:0xbb867c,
    stations:[
      s('tess','TESS-02',-1,5,'talk','The signal is bouncing off the toy track. The relay’s shutter is held shut by that steel axle.'),
      s('axle','Track axle',3,1,'magnet','The shutter unhooks.'),
      s('relay','Toy radio',-2,-5,'pulse','Three notes, then a warning. The kitchen relay lost power.'),
      s('vent','Duct to the kitchen',0,-11,'use'),
      s('rc','RC cart',5,4,'vehicle'),
      s('b-race','Battery Cup',6,-1,'race'),
      {...s('b-secret','Archive · House Rules',-8,-4,'collect','Log 02. Protect life. A quiet machine can still make a choice.'),secret:true},
      {...s('b-scrap','Toy motor',6,-8,'collect'),reward:2},
      {...s('b-stack-scrap','Toy gears',-14,6.35,'collect',undefined,1),reward:2},
    ],
    solids:[solid(-6,1.1,0,3,2.2,5),solid(7,.8,-5,2,1.6,2),solid(2,.35,-7,1.8,.7,1)],
  },
  kitchen: {
    name:'The Kitchen', subtitle:'A current through copper', tag:'UTILITY CIRCUIT',
    tint:0xf1d49b,fog:0x70675a,ground:0x95a8a0,
    stations:[
      s('kettle','Counter relay',-2,5,'pulse','Circuit is stable. The garden vent needs two pressure contacts closed.'),
      s('plate','Twin pressure plate',2,-2,'plate','Both contacts closed. The vent opens.'),
      {...s('weight','Counterweight',4.8,1,'magnet','Counterweight set on the second contact.'),moveTo:[4,0,-2]},
      s('garden-door','Garden vent',0,-11,'use'),
      {...s('k-secret','Archive · The Blackout',7,6,'collect','Log 03. Someone deliberately isolated the underground supply.'),secret:true},
      {...s('k-scrap','Copper contact',-8,-2,'collect'),reward:2},
      s('k-repair','Repair terminal',-6,-6,'repair'),
    ],
    solids:[solid(-6,1.2,0,3,2.4,2),solid(7,1,-4,2.8,2,3),solid(-6,.44,6,3,.88,1.8)],
  },
  garden: {
    name:'The Backyard', subtitle:'Where the rain goes', tag:'RAIN CHANNEL',
    tint:0xd2de92,fog:0x435a4b,ground:0x647458,
    stations:[
      s('fern','FERN-03',1,6,'talk','The rain took their trail. Climb the stepping stones to the tide gauge. Stay clear of the deep channel.'),
      s('gauge','Tide gauge',-2.4,-2.4,'use','A maintenance channel runs beneath the garden.',1.62),
      s('burrow','Drain entrance',0,-11,'use'),
      {...s('g-secret','Archive · Rain Watch',7,-6,'collect','Log 04. Every rain cycle, the machines count the stars reflected in the puddles.'),secret:true},
      {...s('g-scrap','Washer in the reeds',-7,3,'collect'),reward:3},
      s('g-race','Rain Run',7,4,'race'),
      s('g-rest','Dry shelter',-7,-6,'rest'),
      {...s('g-climb','Root handholds',-3.65,2.5,'climb','Climbed the root to the first stone.'),moveTo:[-2.4,.48,1.9]},
    ],
    solids:[solid(-2.4,.225,1.9,2,.45,1.5),solid(-2.4,.55,-.1,2.1,1.1,1.6),solid(-2.4,.81,-2.4,2.4,1.62,2.05),solid(-3.7,-.2,-.2,1,.7,8),solid(6,.6,-3,1.8,1.2,2)],
    hazard:{x:0,z:-.15,rx:5,rz:2.5},
  },
  underground: {
    name:'The Underground', subtitle:'Machines beneath machines', tag:'FOUNDATION LEVEL',
    tint:0xe6a365,fog:0x3d3b3e,ground:0x645f59,
    stations:[
      s('ash','ASH-04',2,5,'talk','The missing units are in stasis. Bypass the surveyor and wake the life-support bus.'),
      s('stasis','Stasis bus',-3,-2,'pulse','Three seats powered. Those readings are real. They’re alive.'),
      s('terminal','Maintenance terminal',0,-11,'use','The surveyor sends you its memory before powering down.'),
      s('origin','Origin archive',-3,-2,'use','We were built to keep the house habitable when nobody was left to do it. The network needs a decision.'),
      s('base','Fabricator',4,1,'build','Fabricated a relay shelter.'),
      s('lab-door','Return lift',0,-11,'use'),
      {...s('u-secret','Archive · Unit Zero',7,-6,'collect','Log 06. Unit Zero left the doors open so the others could choose.'),secret:true},
      {...s('u-scrap','Spare plates',6,6,'collect'),reward:3},
      s('u-repair','Med bay',-7,2,'repair'),
    ],
    solids:[solid(-6,1.2,-4,2.1,2.4,3),solid(5,.7,-5,2.2,1.4,3),solid(-6,.5,6,1.4,1,3)],
  },
  digital: {
    name:'The Digital World', subtitle:'Inside the missing minute', tag:'MEMORY BUS',
    tint:0x92d8c8,fog:0x354a53,ground:0x4b6565,
    stations:[
      s('echo','ECHO',-1,5,'talk','Gravity is held in a register. Flip it at the switch and jump across the memory banks.'),
      s('gravity','Gravity register',3,2,'pulse','Low-gravity mode engaged.'),
      s('memory','Memory bank',-2.5,-4.4,'use','Unit Zero hid the origin archive in the vault beneath the house.',2.45),
      s('disconnect','Disconnect',0,-11,'use'),
      {...s('d-secret','Archive · Three Notes',7,-5,'collect','Log 05. Signal identified. A lullaby encoded as a boot sequence.'),secret:true},
      {...s('d-scrap','Spare register',-8,0,'collect'),reward:2},
    ],
    solids:[solid(-2,.67,-.4,3,1.34,1.7),solid(-2.5,1.225,-4.4,3,2.45,2),solid(7,.65,-2,2,1.3,3)],
  },
};
const v2Stations:Record<number,Station[]>={
  8:[...regions.workshop.stations,
    s('workshop-cart','Service kart',10.5,6.1,'vehicle'),
    s('garage-race','Garage Sprint',12,8.3,'race'),
  ],
  9:[
    ...regions.kitchen.stations.filter(site=>!['plate','garden-door'].includes(site.id)),
    {...s('blackout-assist','TESS-02',5,5,'talk','I’ll take the right contact. Close the other one when my light turns green.'),routine:[[5,0,5],[5,0,3.8],[6.4,0,4.2]],response:'I’m holding the right plate. You can close the left one.'},
    s('blackout-plate','Twin pressure plate',2,-2,'plate','Power is stable. The missing unit’s beacon is coming from the foundation.'),
    s('blackout-exit','Foundation access',0,-11,'use','TESS stays behind to keep the house lights on.'),
    s('circuit-trial','Circuit Trial',-11,6,'race'),
  ],
  10:[
    ...regions.underground.stations.filter(site=>['u-secret','u-scrap','u-repair'].includes(site.id)),
    s('rescue-ash','ASH-04',2,5,'talk','A unit is trapped in the stasis bay. Bring a reserve cell to the cradle before the surveyor drains your charge.'),
    {...s('rescue-cell','Reserve power cell',-5.6,3,'carry','Reserve cell secured. A teammate can grip the other side.'),reward:0},
    s('rescue-dock','Stasis cradle',-3,-2,'deliver','The cradle lights up. FIN-06 opens its eyes.'),
    {...s('rescue-fin','FIN-06',-.5,-3,'talk','I’m all right. I heard the signal coming from under the garden. Take the drain passage.'),routine:[[-.5,0,-3],[1,0,-3.6],[1.2,0,-1.8]],response:'I’ll stay near the cradle while my charge recovers.'},
    s('rescue-exit','Drain passage',0,-11,'use','The old passage opens into daylight.'),
  ],
  11:[
    ...regions.garden.stations.filter(site=>site.id!=='burrow'),
    s('garden-lock','Sluice lock',4,-6,'pulse','The sluice opens. A lab access light flickers beneath the drain.'),
    s('garden-exit','Laboratory drain',0,-11,'use','Water falls away to reveal a cable running down the passage.'),
    s('relay-trial','Twin Relay',10,5,'race'),
    s('survey-trial','Washer Survey',-11,6,'race'),
  ],
  12:[
    ...regions.underground.stations.filter(site=>['u-secret','u-repair'].includes(site.id)),
    {...s('lab-npc','UNIT ZERO',13,7,'talk','The signal was a call for help. Restore the amplifier and you can decide whether the network should carry it.'),routine:[[13,0,7],[14.1,0,6.3],[13.1,0,5.1]],response:'Go ahead. The transmitter is by the signal wall.'},
    s('lab-beacon','Signal decoder',-3,-2,'pulse','Coordinates recovered. A service gate on the east side is responding.'),
    {...s('lab-fuse','Amplifier core',8,3,'magnet','The core slides into the gate contacts. The lab opens.'),moveTo:[10,0,4]},
    s('lab-final','Signal transmitter',15,4.3,'choose'),
  ],
};
export const v2Start=8;
export const v2End=12;
export const isV2=(chapter:number)=>chapter>=v2Start&&chapter<=v2End;
export const campaignChapters=(chapter:number):number[]=>isStory(chapter)?[...storyChapters]:isV3(chapter)?[...v3Route]:isV2(chapter)?[8,9,10,11,12]:[0,1,2,3,4,5,6,7];
export const v2Notes:Record<number,readonly string[]>={
  8:['Follow the striped lane to PIP.','The blue and orange core sits left of the lane. Pull it onto the copper contacts.','Follow the copper cable to the breaker on the right.','Use the orange hatch at the back wall.'],
  9:['Use the lit relay to the left of the entry lane.','Use either the counterweight, TESS near the entry, or a teammate on the right copper contact. Close the left plate.','Use the far vent console to reach the foundation.'],
  10:['Find ASH beside the entry.','Pick up the reserve cell to the left. In co-op another unit can take the second grip. Deliver it to the cradle left of center.','Talk to FIN at the cradle after it wakes.','Go around the pods to the panel on the rear wall.'],
  11:['Find FERN near the first stepping stone.','Use the root grips or jump up the stones on the left to reach the gauge.','Follow the far bank to the blue sluice controls on the right.','Enter the newly opened drain at the rear wall.'],
  12:['Power the decoder near the stasis pods.','Pull the blue amplifier core just before the east-side gate.','Enter the hidden lab and talk to UNIT ZERO.','Use the transmitter at the signal wall and choose who hears the call.'],
};
export const challengeKinds:Record<string,'puzzle'|'relay'|'collect'>={'circuit-trial':'puzzle','relay-trial':'relay','survey-trial':'collect','v3-parkour':'relay','v3-circuit-puzzle':'puzzle','v3-treasure':'collect'};
export const allStations=()=>[...Object.values(regions).flatMap(region=>region.stations),...Object.values(v2Stations).flat(),...Object.values(expansionSites).flat(),...Object.values(storySites).flat()];
export const chapters = [
  { title:'Awakening', region:'workshop', steps:['pip','core','breaker','hatch'], hints:['Speak to PIP beside the service lane.','Use Magnet on the iron core.','Pulse the service breaker.','Open the hatch at the end of the workshop.'] },
  { title:'Lost Frequency', region:'bedroom', steps:['tess','axle','relay','vent'], hints:['Find TESS beside the rug.','Pull the track axle with Magnet.','Pulse the toy radio.','Enter the kitchen duct.'] },
  { title:'Power Failure', region:'kitchen', steps:['kettle','plate','garden-door'], hints:['Pulse the counter relay.','Magnet the counterweight onto the second plate, or ask a friend to stand on it.','Open the garden vent.'] },
  { title:'The Giant Garden', region:'garden', steps:['fern','gauge','burrow'], hints:['Speak to FERN at the edge of the channel.','Jump the stepping stones on the left and read the tide gauge.','Follow the channel to the drain entrance.'] },
  { title:'Missing Units', region:'underground', steps:['ash','stasis','terminal'], hints:['Find ASH by the entrance.','Dodge the surveyor and pulse the stasis bus.','Read the maintenance terminal.'] },
  { title:'Digital Escape', region:'digital', steps:['echo','gravity','memory','disconnect'], hints:['Speak to the echo.','Pulse the gravity register.','Jump from the near bank to the high memory bank.','Disconnect at the far end.'] },
  { title:'Forgotten Origins', region:'underground', steps:['origin','base','lab-door'], hints:['Read the origin archive.','Use the fabricator to build a relay shelter. Collect nearby spare plates if needed.','Take the return lift.'] },
  { title:'Homecoming', region:'workshop', steps:['home-pip','decision'], hints:['Tell PIP what you found.','Choose what to do with the network.'] },
  {title:'Awakening',region:'workshop',steps:['pip','core','breaker','hatch'],hints:['Speak to PIP beside the service lane.','Use Magnet on the iron core.','Pulse the service breaker.','Open the hatch at the end of the workshop.']},
  {title:'Blackout',region:'kitchen',steps:['kettle','blackout-plate','blackout-exit'],hints:['Pulse the counter relay.','Close the twin pressure circuit.','Find the foundation access.']},
  {title:'Missing Unit',region:'underground',steps:['rescue-ash','rescue-dock','rescue-fin','rescue-exit'],hints:['Speak to ASH by the entrance.','Carry a reserve cell to the stasis cradle.','Check on FIN-06.','Enter the drain passage.']},
  {title:'Giant Garden',region:'garden',steps:['fern','gauge','garden-lock','garden-exit'],hints:['Speak to FERN at the edge of the channel.','Jump the stepping stones on the left and read the tide gauge.','Power the sluice lock.','Descend through the laboratory drain.']},
  {title:'Unknown Signal',region:'underground',steps:['lab-beacon','lab-fuse','lab-npc','lab-final'],hints:['Decode the signal.','Move the amplifier core to the gate.','Speak to UNIT ZERO in the lab.','Choose what to transmit.']},
  ...newMissions,
  ...storyMissions,
] as const;
export const finales = {
  connect:{ title:'Many Little Lights', text:'You reconnect the network as a commons. Each unit can listen, answer, or go quiet. On the first evening, every lamp in the house blinks three times.' },
  free:{ title:'The House Goes Quiet', text:'You turn the old instructions off. The units carry lamps into the garden and chart paths of their own. PIP hums three familiar notes.' },
};
const defaultRace: readonly Point[] = [[3,0,3],[4.8,0,-3],[.1,0,-7],[-3.8,0,-5],[-2,0,3]];
const footCourses:Partial<Record<string,readonly Point[]>>={
  'w-race':[[-4.5,0,4],[-3.5,0,-1],[-5,.92,-4.7],[0,0,-8],[4,0,-1],[1,0,5]],
  'garage-race':[[10.5,0,10],[3.8,0,11],[-5.5,0,10],[-5.1,0,5.0],[2.8,0,1.4],[10.8,0,6.1]],
  'circuit-trial':[[-10,0,4],[-10,0,-1],[-7,0,-6],[-11,0,-8]],
  'relay-trial':[[12.8,.26,4.4],[13,.46,1.8],[13,.46,-1.6],[10,0,-4]],
  'survey-trial':[[-13,0,5],[-16,0,0],[-12,0,-5],[-8,0,-8],[-5.6,0,-5]],
  'g-race':[[5.6,0,1],[5.4,0,-3],[0,0,-6],[-5.7,0,-2],[-5.7,0,3],[0,0,6]],
};
export const raceRoute=(station:string)=>raceV3[station]??footCourses[station]??defaultRace;
export const emotes = ['Wave','Thanks','Over here','Need help','Ready','Rest'] as const;
export const expressions = ['Auto','Happy','Sad','Surprised','Confused','Sleepy','Angry','Low battery','Scanning'] as const;
export const colors = ['Ice','Amber','Mint','Lilac'] as const;
const expansionCache=new Map<number,Station[]>();
export function stationsFor(chapter:number): Station[] {
  if(isStory(chapter)||isV3(chapter)){
    const cached=expansionCache.get(chapter);
    if(cached)return cached;
    if(isStory(chapter)){
      const {chapter:source,keep}=storySources[chapter];
      const common=source===undefined?regions[chapters[chapter].region].stations:stationsFor(source);
      const sites=[...common.filter(site=>keep.includes(site.id)),...storySites[chapter]];
      expansionCache.set(chapter,sites);return sites;
    }
    const keep:Record<number,string[]>={13:['pip','core','w-scrap','w-secret','w-rest','w-race'],14:['fern','gauge','g-climb','g-scrap','g-secret','g-race'],15:['b-scrap','b-secret'],16:['u-secret','u-repair'],17:['echo','gravity','d-secret'],18:['k-secret','k-repair'],19:['w-rest','w-race','w-secret']};
    const sites=[...regions[chapters[chapter].region].stations.filter(site=>keep[chapter].includes(site.id)),...expansionSites[chapter]];
    expansionCache.set(chapter,sites);return sites;
  }
  if(v2Stations[chapter]) return v2Stations[chapter];
  if (chapter===7) return [
    ...regions.workshop.stations.filter(item=> !['pip','core','breaker','hatch'].includes(item.id)),
    s('home-pip','PIP-07',1,5,'talk','You found them. Tell me something, unit. Would you rather have a voice in the network or a path of your own?'),
    s('decision','Network switch',0,-9,'choose'),
  ];
  if (chapter===4) return regions.underground.stations.filter(item=> !['origin','lab-door'].includes(item.id));
  if (chapter===6) return regions.underground.stations.filter(item=> !['ash','stasis','terminal'].includes(item.id));
  return regions[chapters[chapter].region].stations;
}
