import { npcLocation } from './npc.js';
import { allStations, challengeKinds, chapters, emotes, isV2, raceRoute, regions, spawn, stationsFor, v2End, v2Start } from './campaign.js';
import type { Point } from './campaign.js';

export interface Progress {
  chapter:number;
  step:number;
  collected:string[];
  activated:string[];
  scrap:number;
  upgrades:number;
  ending:''|'connect'|'free';
  visit:number|null;
  assistSince?:number;
  records:Partial<Record<string,number>>;
}
export interface Player {
  x:number; y:number; z:number; yaw:number; speed:number; battery:number;
  grounded:boolean; motion:string; expression:number; color:number;
  action:string; actionTime:number; vehicle:boolean; online:boolean; cargo:boolean;
  race:{ gate:number; time:number; mode:'foot'|'cart'|'relay'; station:string }|null;
}
export interface Drive { x:number; z:number; jump:boolean; sprint:boolean }
export interface Action { id:string; kind:string; choice?:string }
export const neutral: Drive = {x:0,z:0,jump:false,sprint:false};
export function newProgress(version:1|2=2):Progress { return {chapter:version===1?0:v2Start,step:0,collected:[],activated:[],scrap:0,upgrades:0,ending:'',visit:null,records:{}}; }
export function newPlayer(x=0):Player {
  return {x,y:0,z:spawn[2],yaw:Math.PI,speed:0,battery:100,grounded:true,motion:'idle',expression:0,color:0,action:'',actionTime:0,vehicle:false,online:true,cargo:false,race:null};
}
export function loadProgress(value:unknown):Progress {
  if(value===undefined||value===null)return newProgress();
  const input=(value && typeof value==='object'?value:{}) as Partial<Progress>;
  const number=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.floor(v))):min;
  const list=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter((item):item is string=>typeof item==='string'))].slice(0,200):[];
  const chapter=number(input.chapter,0,chapters.length-1);
  const records:Progress['records']={};
  for (const station of allStations().filter(item=>item.verb==='race')) {
    for (const mode of ['foot','cart','relay']) {
      const key=station.id+'-'+mode;
      const time=input.records?.[key];
      if(typeof time==='number'&&Number.isFinite(time)&&time>0) records[key]=time;
    }
  }
  const ending=(chapter===7||chapter===v2End)&&(input.ending==='connect'||input.ending==='free')?input.ending:'';
  const visit=ending&&Number.isInteger(input.visit)&&travelChapters(chapter).includes(input.visit!)?input.visit!:null;
  return {chapter,step:number(input.step,0,chapters[chapter].steps.length-1),collected:list(input.collected),
    activated:list(input.activated),scrap:number(input.scrap,0,999),upgrades:number(input.upgrades,0,3),
    ending,visit,records};
}
export const surveyChapters=[7,1,2,3,6,5] as const;
export function travelChapters(chapter:number):readonly number[]{return isV2(chapter)?[8,1,9,11,12,5]:surveyChapters;}
export function locationChapter(p:Progress){return p.ending&&p.visit!==null?p.visit:p.chapter;}
export function batteryCapacity(p:Progress){return 100+10*p.upgrades;}
export function goal(p:Progress):string { return chapters[p.chapter].steps[p.step]; }
export function distance(a:Player,[x,y,z]:Point):number { return Math.hypot(a.x-x,(a.y-y)*1.6,a.z-z); }
export function stationPosition(p:Progress,id:string,time=0,players:Iterable<Player>=[]):Point|undefined {
  const site=stationsFor(locationChapter(p)).find(station=>station.id===id);
  if(!site)return;
  if(site.routine)return npcLocation(site,time,chapters[locationChapter(p)].region,p.activated.includes('blackout-assist'),p.assistSince);
  if(id==='rescue-cell'){
    const carrier=[...players].find(unit=>unit.online&&unit.cargo);
    if(carrier)return [carrier.x,carrier.y,carrier.z];
  }
  return site.moveTo && site.verb!=='climb' && p.activated.includes(id) ? site.moveTo : site.p;
}
export function nearby(p:Progress,player:Player,time=0,players:Iterable<Player>=[]) {
  return stationsFor(locationChapter(p))
    .filter(site=>!p.collected.includes(site.id)&& !(['magnet','push','deliver'].includes(site.verb)&&p.activated.includes(site.id))&&!(site.verb==='carry'&&(player.cargo||p.activated.includes(site.id))))
    .map(site=>({site,dist:distance(player,stationPosition(p,site.id,time,players)??site.p)}))
    .filter(item=>item.dist<2.05)
    .sort((a,b)=>a.dist-b.dist)[0]?.site;
}
export function cleanDrive(value:unknown):Drive {
  const data=(value && typeof value==='object'?value:{}) as Partial<Drive>;
  const axis=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.min(1,Math.max(-1,v)):0;
  return {x:axis(data.x),z:axis(data.z),jump:data.jump===true,sprint:data.sprint===true};
}
export function act(p:Progress,player:Player,all:Iterable<Player>,message:Action,time=0):string {
  const {id,kind,choice}=message;
  if(kind==='checkpoint'){
    if(!player.race||challengeKinds[player.race.station]!=='puzzle'||!atCheckpoint(player,player.race))return 'Approach the active circuit checkpoint.';
    return advanceRace(p,player);
  }
  if(kind==='release'&&player.cargo){
    player.cargo=false;
    return 'Grip released.';
  }
  if(kind==='travel') {
    const visit=Number(id);
    if(!p.ending||!travelChapters(p.chapter).some(chapter=>chapter===visit)) return 'Finish the campaign to revisit districts.';
    if(visit===locationChapter(p)) return 'You are already here.';
    p.visit=visit;
    relocate(all,p);
    return 'Returning to '+regions[chapters[visit].region].name+'.';
  }
  if(kind==='emote'&&emotes.some(item=>item===id)) {
    player.action=id; player.actionTime=2.6;
    return 'Signal sent · '+id;
  }
  if(kind==='exit'&&player.vehicle){ player.vehicle=false; player.race=null; return 'Back on foot.'; }
  const site=stationsFor(locationChapter(p)).find(item=>item.id===id);
  if(id==='rescue-fin'&&!p.activated.includes('rescue-dock'))return 'FIN-06 needs power before it can talk.';
  if(id==='lab-npc'&&!p.activated.includes('lab-fuse'))return 'Open the service gate first.';
  const position=stationPosition(p,id,time,all);
  if(!site || !position || distance(player,position)>2.15 || kind!==site.verb) return 'Move closer and use the indicated action.';
  const mandatory=chapters[locationChapter(p)].steps.some(item=>item===id);
  if(mandatory&&(p.ending||goal(p)!==id)) return p.activated.includes(id)?site.response??'Already completed.':'Finish the current objective first.';
  if(id==='blackout-assist'&&p.activated.includes(id))return site.response!;
  const companions=[...all].filter(unit=>unit!==player&&unit.online);
  if(id==='blackout-assist')p.assistSince=time;
  const linked=companions.filter(unit=>unit.cargo);
  const helpingRepair=kind==='repair'&&companions.find(unit=>distance(unit,site.p)<2.3);
  const repairCost=helpingRepair?1:2;
  if(p.collected.includes(id)||(['magnet','push','deliver','carry'].includes(kind)&&p.activated.includes(id))) return 'Already recovered.';
  if(kind==='carry'&&(player.cargo||linked.length>=(id==='rescue-cell'?2:1))) return 'A unit is already carrying the battery.';
  if(id==='rescue-dock'&&linked.some(partner=>distance(partner,site.p)>=2.5))return 'Bring both carriers to the cradle, or release the other grip.';
  if(kind==='deliver'&&!player.cargo) return 'Bring the spare battery from beside the task lamp.';
  if(player.vehicle&&kind!=='race') return 'Exit the cart to use this.';
  if(kind==='choose'&&choice!=='connect'&&choice!=='free') return 'Choose a future for the network.';
  const helper=kind==='plate'?stationPosition(p,'blackout-assist',time,all):undefined;
  const helperOnPlate=p.activated.includes('blackout-assist')&&helper&&Math.hypot(helper[0]-4,helper[2]+2)<.23;
  if(kind==='plate'&&!p.activated.includes('weight')&&!helperOnPlate&&!companions.some(other=>distance(other,[4,0,-2])<1.05)) {
    return 'Hold the second plate with a friend or the counterweight.';
  }
  if(kind==='build' && p.scrap<3) return 'The relay shelter needs 3 scrap.';
  if(kind==='repair' && p.scrap<repairCost) return 'Repairs need 2 scrap.';
  if(kind==='repair' && p.upgrades>=3) return 'All battery upgrades installed.';
  if(kind==='race') {
    const challenge=challengeKinds[id];
    if(challenge&&player.vehicle)return 'Exit the cart to use this.';
    player.race={gate:0,time:0,mode:challenge==='relay'&&companions.length?'relay':player.vehicle?'cart':'foot',station:id};
    return challenge==='puzzle'?'Circuit Trial · Activate the marked checkpoints in order.':challenge==='relay'&&companions.length?'Twin Relay · The starter and teammates alternate gates.':challenge==='collect'?'Washer Survey · Follow the markers and collect five washers.':'Race started. Follow the amber gates.';
  }
  if(kind==='vehicle'&&player.cargo) return 'Deliver the battery before driving.';
  if(kind==='vehicle') { player.vehicle=true; return 'Cart engaged. Sprint boosts the motor.'; }
  if(['rest','deliver'].includes(kind)) player.battery=batteryCapacity(p);
  if(kind==='carry') player.cargo=true;
  if(kind==='deliver') {
    player.cargo=false;
    if(id==='rescue-dock')for(const partner of linked){
      if(distance(partner,site.p)<2.5){
        p.scrap+=3;partner.battery=batteryCapacity(p);partner.action='deliver';partner.actionTime=1.1;
      }
      partner.cargo=false;
    }
    p.activated.push(id==='rescue-dock'?'rescue-cell':'w-cell');
    p.scrap+=site.reward??0;
  }
  if(kind==='push') p.scrap+=site.reward??0;
  if(kind==='climb'&&site.moveTo) [player.x,player.y,player.z]=site.moveTo;
  if(kind==='build') p.scrap-=3;
  if(kind==='repair'){
    p.scrap-=repairCost;p.upgrades+=1;player.battery=batteryCapacity(p);
    if(helpingRepair){
      helpingRepair.battery=batteryCapacity(p);helpingRepair.action='repair';helpingRepair.actionTime=1.1;
    }
  }
  if(kind==='collect') {p.collected.push(id);p.scrap+=site.reward??0;}
  if(kind==='choose') p.ending=choice as Progress['ending'];
  if(['magnet','pulse','plate','build','push','deliver'].includes(kind)||mandatory||id==='blackout-assist') {
    if(!p.activated.includes(id)) p.activated.push(id);
  }
  player.action=kind; player.actionTime=kind==='rest'?2.8:kind==='climb'?.55:1.1;
  if(mandatory&&kind!=='choose') {
    if(p.step<chapters[p.chapter].steps.length-1) p.step++;
    else if (p.chapter<(isV2(p.chapter)?v2End:7)) {
      if(isV2(p.chapter))p.scrap+=2;
      p.chapter++;p.step=0;
      relocate(all,p);
    }
  }
  return site.text??(kind==='collect'? 'Recovered · '+site.label:kind==='repair'?'Battery capacity and impact resistance upgraded.':site.label+' activated.');
}
function relocate(all:Iterable<Player>,progress:Progress){
  let slot=0;
  for(const member of all) {
    const appearance={color:member.color,expression:member.expression,online:member.online,battery:batteryCapacity(progress)};
    Object.assign(member,newPlayer(slot++*.85),appearance);
  }
}
export function atCheckpoint(player:Player,race:NonNullable<Player['race']>):boolean {
  const gate=raceRoute(race.station)[race.gate];
  return Boolean(gate)&&Math.hypot(player.x-gate[0],player.z-gate[2])<=1.55&&Math.abs(player.y-gate[1])<=(gate[1]>.5?.5:1.1);
}
function advanceRace(progress:Progress,player:Player):string {
  const race=player.race!;
  const total=raceRoute(race.station).length;
  if(++race.gate<total)return 'Gate '+race.gate+' / '+total;
  const time=Math.max(.01,Math.round(race.time*100)/100);
  const key=race.station+'-'+race.mode;
  const record=progress.records[key];
  const challenge=challengeKinds[race.station];
  if(!record&&challenge)progress.scrap+=2;
  if(!record||time<record)progress.records[key]=time;
  player.race=null;
  return 'Finish · '+time.toFixed(2)+' s'+(!record||time<record?' · record time':'');
}
export function tickRace(progress:Progress,player:Player,dt:number,all:Iterable<Player>=[player]):string|undefined {
  const race=player.race;
  if(!race) return;
  race.time+=dt;
  const challenge=challengeKinds[race.station];
  if(challenge&&race.time>150){player.race=null;return 'Challenge expired. Return to the flag to replay.';}
  if(challenge==='puzzle')return;
  if(race.mode==='relay'&&race.gate%2) {
    if(![...all].some(unit=>unit!==player&&unit.online&&atCheckpoint(unit,race)))return;
  } else if(!atCheckpoint(player,race))return;
  return advanceRace(progress,player);
}
export function cooperativeDrive(progress:Progress,player:Player,all:Iterable<Player>,input:Drive):Drive {
  if(progress.chapter!==10||!player.cargo)return input;
  const partner=[...all].find(unit=>unit!==player&&unit.online&&unit.cargo);
  if(!partner)return input;
  const dx=partner.x-player.x,dz=partner.z-player.z;
  if(Math.hypot(dx,dz)<1.65||input.x*dx+input.z*dz>=0)return {...input,jump:false};
  return {...input,x:0,z:0,jump:false};
}
