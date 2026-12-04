import { chapters, emotes, raceRoute, regions, spawn, stationsFor } from './campaign.js';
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
  records:Partial<Record<string,number>>;
}
export interface Player {
  x:number; y:number; z:number; yaw:number; speed:number; battery:number;
  grounded:boolean; motion:string; expression:number; color:number;
  action:string; actionTime:number; vehicle:boolean; online:boolean; cargo:boolean;
  race:{ gate:number; time:number; mode:'foot'|'cart'; station:string }|null;
}
export interface Drive { x:number; z:number; jump:boolean; sprint:boolean }
export interface Action { id:string; kind:string; choice?:string }
export const neutral: Drive = {x:0,z:0,jump:false,sprint:false};
export function newProgress():Progress { return {chapter:0,step:0,collected:[],activated:[],scrap:0,upgrades:0,ending:'',visit:null,records:{}}; }
export function newPlayer(x=0):Player {
  return {x,y:0,z:spawn[2],yaw:Math.PI,speed:0,battery:100,grounded:true,motion:'idle',expression:0,color:0,action:'',actionTime:0,vehicle:false,online:true,cargo:false,race:null};
}
export function loadProgress(value:unknown):Progress {
  const input=(value && typeof value==='object'?value:{}) as Partial<Progress>;
  const number=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,Math.floor(v))):min;
  const list=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter((item):item is string=>typeof item==='string'))].slice(0,200):[];
  const chapter=number(input.chapter,0,chapters.length-1);
  const records:Progress['records']={};
  for (const station of Object.values(regions).flatMap(region=>region.stations).filter(item=>item.verb==='race')) {
    for (const mode of ['foot','cart']) {
      const key=station.id+'-'+mode;
      const time=input.records?.[key];
      if(typeof time==='number'&&Number.isFinite(time)&&time>0) records[key]=time;
    }
  }
  const ending=chapter===7&&(input.ending==='connect'||input.ending==='free')?input.ending:'';
  const visit=ending&&Number.isInteger(input.visit)&&surveyChapters.includes(input.visit! as typeof surveyChapters[number])?input.visit!:null;
  return {chapter,step:number(input.step,0,chapters[chapter].steps.length-1),collected:list(input.collected),
    activated:list(input.activated),scrap:number(input.scrap,0,999),upgrades:number(input.upgrades,0,3),
    ending,visit,records};
}
export const surveyChapters=[7,1,2,3,6,5] as const;
export function locationChapter(p:Progress){return p.ending&&p.visit!==null?p.visit:p.chapter;}
export function batteryCapacity(p:Progress){return 100+10*p.upgrades;}
export function goal(p:Progress):string { return chapters[p.chapter].steps[p.step]; }
export function distance(a:Player,[x,y,z]:Point):number { return Math.hypot(a.x-x,(a.y-y)*1.6,a.z-z); }
export function stationPosition(p:Progress,id:string):Point|undefined {
  const site=stationsFor(locationChapter(p)).find(station=>station.id===id);
  return site && (site.moveTo && site.verb!=='climb' && p.activated.includes(id) ? site.moveTo : site.p);
}
export function nearby(p:Progress,player:Player) {
  return stationsFor(locationChapter(p))
    .filter(site=>!p.collected.includes(site.id)&& !(['magnet','push','deliver'].includes(site.verb)&&p.activated.includes(site.id))&&!(site.verb==='carry'&&(player.cargo||p.activated.includes(site.id))))
    .map(site=>({site,dist:distance(player,stationPosition(p,site.id)??site.p)}))
    .filter(item=>item.dist<2.05)
    .sort((a,b)=>a.dist-b.dist)[0]?.site;
}
export function cleanDrive(value:unknown):Drive {
  const data=(value && typeof value==='object'?value:{}) as Partial<Drive>;
  const axis=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.min(1,Math.max(-1,v)):0;
  return {x:axis(data.x),z:axis(data.z),jump:data.jump===true,sprint:data.sprint===true};
}
export function act(p:Progress,player:Player,all:Iterable<Player>,message:Action):string {
  const {id,kind,choice}=message;
  if(kind==='travel') {
    const visit=Number(id);
    if(!p.ending||!surveyChapters.some(chapter=>chapter===visit)) return 'Finish the campaign to revisit districts.';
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
  const position=stationPosition(p,id);
  if(!site || !position || distance(player,position)>2.15 || kind!==site.verb) return 'Move closer and use the indicated action.';
  const mandatory=chapters[locationChapter(p)].steps.some(item=>item===id);
  if(mandatory&&(p.ending||goal(p)!==id)) return p.activated.includes(id)?'Already completed.':'Finish the current objective first.';
  if(p.collected.includes(id)||(['magnet','push','deliver','carry'].includes(kind)&&p.activated.includes(id))) return 'Already recovered.';
  if(kind==='carry'&&[...all].some(member=>member.cargo)) return 'A unit is already carrying the battery.';
  if(kind==='deliver'&&!player.cargo) return 'Bring the spare battery from beside the task lamp.';
  if(player.vehicle&&kind!=='race') return 'Exit the cart to use this.';
  if(kind==='choose'&&choice!=='connect'&&choice!=='free') return 'Choose a future for the network.';
  if(kind==='plate'&&!p.activated.includes('weight')&&![...all].some(other=>other!==player&&other.online&&distance(other,[4,0,-2])<1.05)) {
    return 'Hold the second plate with a friend or the counterweight.';
  }
  if(kind==='build' && p.scrap<3) return 'The relay shelter needs 3 scrap.';
  if(kind==='repair' && p.scrap<2) return 'Repairs need 2 scrap.';
  if(kind==='repair' && p.upgrades>=3) return 'All battery upgrades installed.';
  if(kind==='race') {
    player.race={gate:0,time:0,mode:player.vehicle?'cart':'foot',station:id};
    return 'Race started. Follow the amber gates.';
  }
  if(kind==='vehicle'&&player.cargo) return 'Deliver the battery before driving.';
  if(kind==='vehicle') { player.vehicle=true; return 'Cart engaged. Sprint boosts the motor.'; }
  if(['rest','deliver'].includes(kind)) player.battery=batteryCapacity(p);
  if(kind==='carry') player.cargo=true;
  if(kind==='deliver') {
    player.cargo=false;
    p.activated.push('w-cell');
    p.scrap+=site.reward??0;
  }
  if(kind==='push') p.scrap+=site.reward??0;
  if(kind==='climb'&&site.moveTo) [player.x,player.y,player.z]=site.moveTo;
  if(kind==='build') p.scrap-=3;
  if(kind==='repair'){p.scrap-=2;p.upgrades+=1;player.battery=batteryCapacity(p);}
  if(kind==='collect') {p.collected.push(id);p.scrap+=site.reward??0;}
  if(kind==='choose') p.ending=choice as Progress['ending'];
  if(['magnet','pulse','plate','build','push','deliver'].includes(kind)||mandatory) {
    if(!p.activated.includes(id)) p.activated.push(id);
  }
  player.action=kind; player.actionTime=kind==='rest'?2.8:kind==='climb'?.55:1.1;
  if(mandatory&&kind!=='choose') {
    if(p.step<chapters[p.chapter].steps.length-1) p.step++;
    else if (p.chapter<chapters.length-1) {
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
export function tickRace(progress:Progress,player:Player,dt:number):string|undefined {
  const race=player.race;
  if(!race) return;
  race.time+=dt;
  const gates=raceRoute(race.station);
  const gate=gates[race.gate];
  if(Math.hypot(player.x-gate[0],player.z-gate[2])>1.55||Math.abs(player.y-gate[1])>(gate[1]>.5?.5:1.1)) return;
  if(++race.gate<gates.length) return 'Gate '+race.gate+' / '+gates.length;
  const time=Math.round(race.time*100)/100;
  const key=race.station+'-'+race.mode;
  const record=progress.records[key];
  if(!record||time<record) progress.records[key]=time;
  player.race=null;
  return 'Finish · '+time.toFixed(2)+' s'+(!record||time<record?' · record time':'');
}
