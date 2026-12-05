import { regions } from './campaign.js';
import type { Point, RegionId } from './campaign.js';

export interface Solid { p:Point; size:Point; yaw?:number }
const block=(x:number,y:number,z:number,w:number,h:number,d:number,yaw?:number):Solid=>({p:[x,y,z],size:[w,h,d],yaw});
export const floorBounds={left:-18.6,right:18.6,back:-15.15,front:15.4};
const width=floorBounds.right-floorBounds.left,depth=floorBounds.front-floorBounds.back;
const midZ=(floorBounds.front+floorBounds.back)/2;
export const boundaries:Solid[]=[
  block(floorBounds.left-.3,4,midZ,.6,8,depth+1),
  block(floorBounds.right+.3,4,midZ,.6,8,depth+1),
  block(0,4,floorBounds.back-.3,width+.6,8,.6),
  block(0,4,floorBounds.front+.3,width+.6,8,.6),
];
export const ground=block(0,-.5,midZ,width+1,1,depth+1);
export const shelterOrigin:Point=[6,0,-.8];
export const shelterParts=[
  {kind:'base',shape:block(0,.28,0,2.78,.56,2.25)},
  {kind:'post',shape:block(-1.23,1.48,0,.23,2.04,2.2)},
  {kind:'post',shape:block(1.23,1.48,0,.23,2.04,2.2)},
  {kind:'roof',shape:block(0,2.66,0,2.96,.42,2.62)},
  {kind:'step',shape:block(0,.095,1.74,1.86,.19,.52)},
  {kind:'step',shape:block(0,.19,1.39,1.86,.38,.34)},
] as const;
export const shelterSolids=shelterParts.map(({shape})=>({...shape,p:shape.p.map((coordinate,i)=>coordinate+shelterOrigin[i]) as unknown as Point}));

export const furniture:Record<RegionId,{kind:'drawers'|'bench'|'stack'|'planter'|'locker'|'bridge'; shape:Solid}[]>={
  workshop:[{kind:'drawers',shape:block(14,1.65,2,3.4,3.3,2)}, {kind:'bench',shape:block(-13,.3,8.1,4.2,.6,2.3)},{kind:'stack',shape:block(-13,.23,10,2.8,.46,1.15)},{kind:'bench',shape:block(-13,.57,5.85,3.7,1.14,1.95)}],
  bedroom:[{kind:'drawers',shape:block(13,2.25,-5,4.8,4.5,2.5)},{kind:'stack',shape:block(12,.36,6,3.4,.72,2.1)},{kind:'bench',shape:block(-13.8,.23,4,3.8,.46,2.2)},{kind:'stack',shape:block(-14,.5,6.35,3.3,1,2.5)}],
  kitchen:[{kind:'locker',shape:block(15,2.7,1,3.1,5.4,2.8)},{kind:'stack',shape:block(-13.2,.26,5,3.2,.52,2.4)}],
  garden:[{kind:'planter',shape:block(-13,1,1,5.2,2.0,3.2)},{kind:'bridge',shape:block(13,.23,0,3.1,.46,7.2)},{kind:'stack',shape:block(13,.13,4.4,2.5,.26,1)}],
  underground:[{kind:'locker',shape:block(13,1.75,-3,3.6,3.5,2.8)},{kind:'bench',shape:block(-12.7,.39,3,4.1,.78,2.35)}],
  digital:[{kind:'bridge',shape:block(13,.35,-1,3.2,.7,7)},{kind:'stack',shape:block(13,.17,3.3,2.8,.34,1.7)}],
};
const siteSolids:Record<RegionId,Solid[]>={
  workshop:[
    block(6,2.31,-4.6,3,4.5,1.6),block(6,.28,-4.6,3.75,.47,2.9),
    block(-6,1.24,-5.2,5.6,.54,3.2),block(-8,1.05,-.8,1.9,2,2.55),block(7,.43,3,1.4,.86,2),
    block(-12,2.49,1,3.1,.32,4),
    ...[-13.12,-10.88].flatMap(x=>[-.55,2.55].map(z=>block(x,1.18,z,.28,2.36,.34))),
    block(12,1.72,-9,4,3.4,3.5),
    block(10.4,3.58,.5,5.2,.34,2.65),block(8.18,1.77,.5,.62,3.54,2.45),block(12.55,1.77,.5,.56,3.54,2.45),
    block(11.4,.49,3.11,1.2,.98,1.1),block(11.4,1.32,2.55,1.2,.65,.65),
    block(12.95,2.18,5.67,1.7,.24,1.75),block(12.95,.95,5.67,1.0,1.9,1.15),
  ],
  bedroom:[block(-9,4.4,-5,7.7,2.32,14.8),
    ...[-3.15,3.15].flatMap(x=>[-6.7,6.7].map(z=>block(x-9,1.9,z-5,.85,4.1,.85))),
    ...Array.from({length:4},(_,n)=>block(7.5+n*.3,.65+n*.24,-4-n*1.15,1.5,1.5,1.5,n*.31)),
    block(9,2.5,1.2,1.55,4.1,1.55)],
  kitchen:[block(7,1.39,-4.15,3.4,2.7,2.9,.28),block(-7,1,-1.25,3.1,1.7,3.1,.25),
    ...[-10,-6,-2,6,10].map(x=>block(x,2.2,-14.35,3.94,4.3,1.25))],
  garden:regions.garden.solids.filter(shape=>shape.p[1]>=0),
  underground:[-8,-4.6,-1.2,2.2].map(x=>block(x,1.55,-8.55,1.69,3.1,1.69)),
  digital:regions.digital.solids,
};
export const districtFixtures:Record<RegionId,Solid[]> = {
  workshop:[block(-14.7,1.5,-12.85,4.7,3,1.1),block(13.6,.72,10.8,3.1,1.44,1.75)],
  bedroom:[block(14.9,1.85,-11.9,4.1,3.7,1.45)],
  kitchen:[block(-16,1.39,-2.25,1.5,2.78,3.5)],
  garden:[block(9.35,.35,-11.8,3.4,.7,1.05,.12)],
  underground:[block(-11.2,1.45,-12.3,3.5,2.9,1.15)],
  digital:[block(-11.4,.95,-7.2,2.5,1.9,1.25)],
};
export function regionSolids(id:RegionId,built=false):Solid[] {
  const doorway=block(0,1.8,-12.13,4.25,3.7,.76);
  return [...boundaries,doorway,...siteSolids[id],...districtFixtures[id],...furniture[id].map(item=>item.shape),
    ...(id==='underground'&&built?shelterSolids:[])];
}

export const labGate=block(10.8,1.8,4.5,.42,3.6,2.9);
export const labWalls=[
  block(10.8,2.1,1.85,.48,4.2,2.4),block(10.8,2.1,8.2,.48,4.2,4.4),
  block(14.8,2.1,.68,8.1,4.2,.48),block(14.8,2.1,10.45,8.1,4.2,.48),
  block(16.9,.73,1.95,2,1.46,1.45),block(17.2,.63,8.75,1.9,1.26,1.45),
];

export const expansionTerrain:Record<number,Solid[]>={
  13:[block(-6,.24,-2.7,2.2,.48,1.23),block(-6,.45,-3.75,2.2,.9,.88)],
  14:[block(-17.2,1.18,-7.1,.82,2.36,6.1),block(-13.35,1.16,-7.1,.76,2.32,6.1),
      block(-15.28,2.75,-7.1,4.36,.73,6.1),block(-15.27,1.43,-10.25,4.34,2.86,.55)],
  15:[block(14,.22,3.5,3.2,.44,1.02),block(14,.11,2.5,3,.22,1.17),block(13.9,.12,4.55,3.2,.24,1.1)],
  16:[block(-14.4,1.6,-4.4,.6,3.2,8),block(-17.1,1.6,-4.4,.6,3.2,8),block(-15.7,3.18,-4.4,3.28,.38,8)],
  17:[block(12.6,.45,-8.8,3,.9,2.1),block(15.7,.67,-8.8,1.8,1.34,2.07)],
  19:[block(-6,.24,-2.7,2.2,.48,1.23),block(-6,.45,-3.75,2.2,.9,.88)],
};
expansionTerrain[24]=expansionTerrain[14];
expansionTerrain[25]=expansionTerrain[16];
export const labChapter=(chapter:number)=>chapter===12||chapter===16||chapter===25;
