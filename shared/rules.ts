import type { ChassisStyle } from './appearance.js';
import { freeDistricts, freeField, readField } from './world-mode.js';
import type { FieldRules } from './world-mode.js';
import { activeScene, canWaystations, conversation, guardian, isStory, newStory, readStory, sceneControl, optionalStations, storyEnd, storyStart } from './story.js';
import type { Outcome, StorySave } from './story.js';
import { climate, courseVehicle, isV3, rideObjectives, v3End, v3Start, vehicleDocks, weatherCache } from './expansion.js';
import type { VehicleKind } from './expansion.js';
import { baseStations, newMatch, newWorkshop, readWorkshop, workshopAction } from './workshop.js';
import type { WorkshopSave } from './workshop.js';
import { npcLocation } from './npc.js';
import { allStations, challengeKinds, chapters, emotes, isV2, raceRoute, regions, spawn, stationsFor, v2End, v2Start } from './campaign.js';
import type { Point, Verb } from './campaign.js';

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
  workshop?:WorkshopSave;
  story?:StorySave;
  field?:FieldRules;
  records:Partial<Record<string,number>>;
}
export interface Player {
  x:number; y:number; z:number; yaw:number; speed:number; battery:number;
  grounded:boolean; motion:string; expression:number; color:number;
  action:string; actionTime:number; vehicle:boolean; online:boolean; cargo:boolean;
  finish?:number;
  style?:ChassisStyle;
  name?:string;
  ready?:boolean;
  ride?:{id:string;kind:VehicleKind;seat:'driver'|'passenger'};
  race:{ gate:number; time:number; mode:'foot'|'cart'|'relay'; station:string }|null;
}
export interface Drive { x:number; z:number; jump:boolean; sprint:boolean }
export interface Action { id:string; kind:string; choice?:string }
export const neutral: Drive = {x:0,z:0,jump:false,sprint:false};
export function newProgress(version:1|2|3|4=4):Progress { return {chapter:version===1?0:version===2?v2Start:version===3?v3Start:storyStart,...(version>=3?{workshop:newWorkshop()}:{}),...(version===4?{story:newStory()}:{}),step:0,collected:[],activated:[],scrap:0,upgrades:0,ending:'',visit:null,records:{}}; }
export function newExpedition(mission:unknown,difficulty:unknown,region:unknown):Progress{
  const mode=mission==='free'?'exploration':'story';
  const progress=newProgress(mission==='mechanical'||mission==='free'?3:4);
  progress.field=readField({mode,difficulty})??{mode,difficulty:'standard'};
  if(mission==='free'){
    const district=typeof region==='number'&&Number.isInteger(region)?freeDistricts[region]:undefined;
    progress.chapter=district??freeDistricts[0];
    progress.activated=['lab-fuse','craft-airframe'];
    progress.workshop!.gear.push('scanner');
  }
  return progress;
}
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
  const field=readField(input.field);
  const ending=(chapter===7||chapter===v2End||chapter===v3End||chapter===storyEnd)&&(input.ending==='connect'||input.ending==='free')?input.ending:'';
  const visit=(ending||freeField(field))&&Number.isInteger(input.visit)&&travelChapters(chapter).includes(input.visit!)?input.visit!:null;
  return {chapter,step:number(input.step,0,chapters[chapter].steps.length-1),collected:list(input.collected),
    activated:list(input.activated),scrap:number(input.scrap,0,999),upgrades:number(input.upgrades,0,3),
    ending,visit,records,...(field?{field}:{}),...(isV3(chapter)||isStory(chapter)?{workshop:readWorkshop(input.workshop)}:{}),...(isStory(chapter)?{story:readStory(input.story)}:{})};
}
export function restartStory(source:Progress,chapter?:number):Progress|null {
  if(!source.story)return null;
  if(chapter===undefined&&!source.ending||chapter!==undefined&&(!isStory(chapter)||!source.story.completed.includes(chapter)))return null;
  const p=newProgress(4);
  p.story!.completed=[...source.story.completed];
  p.story!.outcomes=[...source.story.outcomes];
  if(source.story.best)p.story!.best={...source.story.best};
  p.story!.loop=source.story.loop+(chapter===undefined?1:0);
  p.records={...source.records};
  p.upgrades=source.upgrades;
  if(source.workshop&&p.workshop){
    p.workshop.gear=[...source.workshop.gear];
    p.workshop.finish=source.workshop.finish;
    p.workshop.paint=source.workshop.paint;
  }
  if(chapter!==undefined)p.chapter=chapter;
  return p;
}
export { freeDistricts };
export const surveyChapters=[7,1,2,3,6,5] as const;
export function travelChapters(chapter:number):readonly number[]{return isStory(chapter)?[29,21,28,24,25,26]:isV3(chapter)?[19,15,18,14,16,17]:isV2(chapter)?[8,1,9,11,12,5]:surveyChapters;}
export function locationChapter(p:Progress){return (p.ending||freeField(p.field))&&p.visit!==null?p.visit:p.chapter;}
export function batteryCapacity(p:Progress){return 100+10*p.upgrades+(p.workshop?.gear.includes('energy')?25:0);}
export function goal(p:Progress):string { return chapters[p.chapter].steps[p.step]; }
export function distance(a:Player,[x,y,z]:Point):number { return Math.hypot(a.x-x,(a.y-y)*1.6,a.z-z); }
export function liveStations(p:Progress,time=0) {
  const chapter=locationChapter(p);
  const sites=stationsFor(chapter);
  if(isStory(chapter))return [...sites.filter(site=>optionalStations(p.story??newStory(),site.id)&&(site.id!=='story-service-charge'||p.activated.includes('story-service'))&&(site.id!=='bench-cache'||p.activated.includes('bench-latch'))),...baseStations(p,chapter)];
  if(!isV3(chapter))return sites;
  const active=climate(chapter,time,chapters[chapter].region).event;
  return [...sites,...baseStations(p,chapter),...(active?[weatherCache(chapter)]:[])];
}
export function stationPosition(p:Progress,id:string,time=0,players:Iterable<Player>=[]):Point|undefined {
  const site=liveStations(p,time).find(station=>station.id===id);
  if(!site)return;
  if(site.verb==='vehicle'){
    const driver=[...players].find(unit=>unit.online&&unit.ride?.id===id&&unit.ride.seat==='driver');
    if(driver)return [driver.x,driver.y,driver.z];
    const parked=p.workshop?.parking[id];
    if(parked)return parked;
  }
  if(id==='story-fin'&&!p.activated.includes('rescue-dock'))return site.p;
  if(id==='story-service-charge'&&!p.activated.includes('story-service'))return;
  if(site.routine)return npcLocation(site,time,chapters[locationChapter(p)].region,p.activated.includes('blackout-assist'),p.assistSince);
  if(id==='rescue-cell'){
    const carrier=[...players].find(unit=>unit.online&&unit.cargo);
    if(carrier)return [carrier.x,carrier.y,carrier.z];
  }
  return site.moveTo && site.verb!=='climb' && p.activated.includes(id) ? site.moveTo : site.p;
}
export function nearby(p:Progress,player:Player,time=0,players:Iterable<Player>=[],verb?:Verb) {
  return liveStations(p,time)
    .filter(site=>!verb||verb===site.verb)
    .filter(site=>!player.vehicle||site.verb==='race'||rideObjectives.includes(site.id))
    .filter(site=>!p.collected.includes(site.id)&&(!conversation(site.id)||!p.activated.includes(site.id))&& !(['magnet','push','deliver'].includes(site.verb)&&p.activated.includes(site.id))&&!(site.verb==='carry'&&(player.cargo||p.activated.includes(site.id))))
    .map(site=>({site,dist:distance(player,stationPosition(p,site.id,time,players)??site.p)}))
    .filter(item=>item.dist<(item.site.verb==='magnet'&&p.workshop?.gear.includes('magnet')?3.4:2.05))
    .sort((a,b)=>a.dist-b.dist)[0]?.site;
}
export function cleanDrive(value:unknown):Drive {
  const data=(value && typeof value==='object'?value:{}) as Partial<Drive>;
  const axis=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.min(1,Math.max(-1,v)):0;
  return {x:axis(data.x),z:axis(data.z),jump:data.jump===true,sprint:data.sprint===true};
}
export function act(p:Progress,player:Player,all:Iterable<Player>,message:Action,time=0):string {
  const {id,kind,choice}=message;
  const units=[...all];
  const chapter=locationChapter(p);
  if(p.story&&isStory(chapter)){
    if(kind==='scene')return sceneControl(p.story,chapter,player,units,message,time);
    if(activeScene(p.story,chapter,time))return 'The film is playing.';
  }
  const workshop=workshopAction(p,player,units,message,chapter);
  if(workshop!==undefined)return workshop;
  if(kind==='kick'){
    const ball=chapter===18?p.workshop?.football:undefined;
    if(!ball||ball.remaining<=0||player.vehicle||player.y>.5||Math.hypot(player.x-ball.x,player.z-ball.z)>1.25)return 'Move close to the football first.';
    const vx=ball.x-player.x,vz=ball.z-player.z,len=Math.max(.15,Math.hypot(vx,vz));
    ball.vx=vx/len*6.8;ball.vz=vz/len*6.8;player.action='push';player.actionTime=.4;
    return 'Kick';
  }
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
    if((!p.ending&&!freeField(p.field))||!travelChapters(p.chapter).some(chapter=>chapter===visit)) return 'Finish the campaign to revisit districts.';
    if(visit===locationChapter(p)) return 'You are already here.';
    p.visit=visit;
    relocate(all,p);
    return 'Returning to '+regions[chapters[visit].region].name+'.';
  }
  if(kind==='emote'&&emotes.some(item=>item===id)) {
    player.action=id; player.actionTime=2.6;
    return 'Signal sent · '+id;
  }
  if(kind==='exit'&&player.vehicle){
    if(player.ride&&(player.y>.75||player.ride.kind==='skiff'&&player.x>11.25))return 'Return to the dock or lower the vehicle before exiting.';
    if(player.ride&&player.speed>2.25)return 'Brake before stepping out.';
    disembark(p,player,units);player.action='exit';player.actionTime=.35;
    return 'Back on foot.';
  }
  const site=liveStations(p,time).find(item=>item.id===id);
  if((id==='rescue-fin'||id==='story-fin')&&!p.activated.includes('rescue-dock'))return 'FIN-06 needs power before it can talk.';
  if((id==='lab-npc'||id==='story-zero'||id==='story-terminal')&&!p.activated.includes('lab-fuse'))return 'Open the service gate first.';
  const position=stationPosition(p,id,time,all);
  if(!site || !position || distance(player,position)>(kind==='magnet'&&p.workshop?.gear.includes('magnet')?3.5:2.15) || kind!==site.verb) return 'Move closer and use the indicated action.';
  if(id==='v3-football'&&p.workshop&&kind==='use'){
    if((p.workshop.football?.remaining??0)>0)return 'Football is already in progress.';
    p.workshop.football=newMatch();return 'Football started. Kick the ball into either goal.';
  }
  if(id.startsWith('base-')&&kind==='use')return 'Open Workshop for the controls on this station.';
  const mandatory=!freeField(p.field)&&chapters[locationChapter(p)].steps.some(item=>item===id);
  if(mandatory&&(p.ending||goal(p)!==id)) return p.activated.includes(id)?site.response??'Already completed.':'Finish the current objective first.';
  if(id==='blackout-assist'&&p.activated.includes(id))return site.response!;
  const companions=[...all].filter(unit=>unit!==player&&unit.online);
  if(id==='blackout-assist')p.assistSince=time;
  const story=p.story;
  if(story&&isStory(chapter)){
    if(id==='story-contact'){
      if(!p.activated.includes('story-weight')&&!companions.some(unit=>distance(unit,[4,0,-2])<1.05))return 'Place the counterweight or ask a teammate to hold the right contact.';
      if(guardian(chapter,time,false)?.active)return 'Wait for the carriage lamp to turn green.';
    }
    if(id==='story-bank'&&(!p.activated.includes('gravity')||guardian(chapter,time,false)?.active))return 'Enable low gravity and pulse the tuner while its lamp is green.';
    if(id==='story-west'){
      const assisted=story.choices['story-fin']==='stay'||p.activated.includes('story-service')||companions.some(unit=>distance(unit,[4,0,-3])<1.1);
      if(guardian(chapter,time,false)?.active&&!assisted)return 'Wait for the green phase, or have a teammate hold the east relay.';
    }
  }
  const linked=companions.filter(unit=>unit.cargo);
  const helpingRepair=kind==='repair'&&companions.find(unit=>distance(unit,site.p)<2.3);
  const repairCost=helpingRepair?1:2;
  if(p.collected.includes(id)||(['magnet','push','deliver','carry'].includes(kind)&&p.activated.includes(id))) return 'Already recovered.';
  if(kind==='carry'&&(player.cargo||linked.length>=(id==='rescue-cell'?2:1))) return 'A unit is already carrying the battery.';
  if(id==='rescue-dock'&&linked.some(partner=>distance(partner,site.p)>=2.5))return 'Bring both carriers to the cradle, or release the other grip.';
  if(kind==='deliver'&&!player.cargo) return 'Bring the spare battery from beside the task lamp.';
  const vehicleObjective=rideObjectives.includes(id);
  if(player.vehicle&&kind!=='race'&&!vehicleObjective) return 'Exit the cart to use this.';
  if((id==='cargo-load'||id==='garage-unload')&&player.ride?.kind!=='truck')return 'Use the trail truck for this cargo.';
  if(id==='pond-beacon'&&player.ride?.kind!=='skiff')return 'Use the skiff to reach the buoy.';
  if(id==='sky-gate'&&(player.ride?.kind!=='aircraft'||player.y<2.35))return 'Fly the Paperwing up to the signal gate.';
  if(id==='builders-charge'&&(!p.workshop?.gear.includes('energy')||!p.workshop.pieces.some(piece=>piece.kind==='charger')))return 'Craft Energy Module and place a charger first.';
  if(id==='craft-airframe'&&!p.workshop?.gear.includes('airframe'))return 'Craft a Flight Coupler at the workbench first.';
  if(id==='v3-aircraft'&&!p.activated.includes('craft-airframe'))return 'Repair the aircraft at the launch stand first.';
  if(kind==='race'&&courseVehicle[id]!==undefined&&player.ride?.kind!==courseVehicle[id])return 'Enter the matching vehicle to start this course.';
  if(freeField(p.field)&&kind==='choose')return 'The story transmitter is dormant in this world.';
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
  if(kind==='vehicle') {
    const model=vehicleDocks[id]??(id.startsWith('base-')?'kart':undefined);
    if(model){
      const driver=units.find(unit=>unit.online&&unit.ride?.id===id&&unit.ride.seat==='driver');
      if(driver){
        if(model==='board'||model==='drone'||units.some(unit=>unit.online&&unit.ride?.id===id&&unit.ride.seat==='passenger'))return 'No passenger seat is free.';
        if(driver.speed>1.8)return 'Wait for the vehicle to slow down.';
      }
      player.ride={id,kind:model,seat:driver?'passenger':'driver'};
      [player.x,player.y,player.z]=position;
      if(model==='truck'&&p.activated.includes('cargo-load')&&!p.activated.includes('garage-unload'))player.cargo=true;
    }
    player.action='enter';player.actionTime=.45;
    player.vehicle=true;return player.ride?.seat==='passenger'?'Passenger seated.':'Vehicle engaged. Sprint boosts the motor.';
  }
  if(['rest','deliver'].includes(kind)) player.battery=batteryCapacity(p);
  if(kind==='carry')player.cargo=true;
  if(id==='cargo-load')for(const unit of units)if(unit.ride?.id===player.ride?.id)unit.cargo=true;
  if(id==='garage-unload')for(const unit of units)if(unit.ride?.kind==='truck')unit.cargo=false;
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
  if(kind==='collect') {
    p.collected.push(id);p.scrap+=site.reward??0;
    if(p.workshop){
      const gain=id.startsWith('weather-')||site.secret?'circuit':chapters[chapter].region==='garden'?'fiber':'alloy';
      p.workshop.bag[gain]=Math.min(99,p.workshop.bag[gain]+2);
    }
  }
  if(story&&isStory(chapter)&&conversation(id)&&mandatory){
    const option=conversation(id)!.options.find(([key])=>key===choice);
    if(!option)return 'Choose what to say.';
    if(id==='story-end'){
      if(choice==='waystations'&&!canWaystations(story,p.collected))return 'Find the charter and earn both FIN’s and UNIT ZERO’s trust.';
      const outcome=option[0] as Outcome;
      story.outcome=outcome;
      if(!story.outcomes.includes(outcome))story.outcomes.push(outcome);
      if(!story.completed.includes(chapter))story.completed.push(chapter);
      p.ending=outcome==='independent'?'free':'connect';
      p.activated.push(id);
      story.scene={chapter,start:time,outcome};
      return option[2];
    }
    story.choices[id]=option[0];
    if(id==='story-fin'&&story.choices['story-radio']==='answer')player.battery=batteryCapacity(p);
    p.activated.push(id);p.step++;
    player.action='talk';player.actionTime=1.1;
    if(p.step===1)story.scene={chapter,start:time};
    return option[2];
  }
  if(kind==='choose') p.ending=choice as Progress['ending'];
  if(['magnet','pulse','plate','build','push','deliver'].includes(kind)||mandatory||id==='blackout-assist') {
    if(!p.activated.includes(id)) p.activated.push(id);
  }
  player.action=kind; player.actionTime=kind==='rest'?2.8:kind==='climb'?.55:1.1;
  if(mandatory&&kind!=='choose') {
    if(p.step<chapters[p.chapter].steps.length-1) {
      if(story&&isStory(chapter)&&p.step===0)story.scene={chapter,start:time};
      p.step++;
    }
    else if (p.chapter<(isStory(p.chapter)?storyEnd:isV3(p.chapter)?v3End:isV2(p.chapter)?v2End:7)) {
      if(isV2(p.chapter)||isV3(p.chapter)||isStory(p.chapter))p.scrap+=2;
      if(story&&isStory(chapter)&&!story.completed.includes(chapter))story.completed.push(chapter);
      if(p.workshop){p.workshop.bag.alloy=Math.min(99,p.workshop.bag.alloy+2);p.workshop.bag.fiber=Math.min(99,p.workshop.bag.fiber+1);p.workshop.bag.circuit=Math.min(99,p.workshop.bag.circuit+1);}
      p.chapter++;p.step=0;
      relocate(all,p);
    }
  }
  return site.text??(kind==='collect'? 'Recovered · '+site.label:kind==='repair'?'Battery capacity and impact resistance upgraded.':site.label+' activated.');
}
export function disembark(progress:Progress,player:Player,units:Iterable<Player>,park=true){
  const ride=player.ride;
  if(ride?.seat==='driver'){
    if(park&&progress.workshop&&player.y<.75)
      progress.workshop.parking[ride.id]=[player.x,Math.max(0,player.y),player.z];
    for(const unit of units)if(unit!==player&&unit.ride?.id===ride.id){
      delete unit.ride;unit.vehicle=false;unit.race=null;unit.cargo=false;
      if(ride.kind==='skiff'&&unit.x<11.6)unit.x=9.7;
    }
  }
  if(ride?.kind==='skiff'&&player.x<11.6)player.x=9.7;
  if(ride?.kind==='truck')player.cargo=false;
  delete player.ride;player.vehicle=false;player.race=null;
}
function relocate(all:Iterable<Player>,progress:Progress){
  let slot=0;
  for(const member of all) {
    const appearance={color:member.color,expression:member.expression,online:member.online,ready:member.ready,battery:batteryCapacity(progress),finish:member.finish,style:member.style,name:member.name};
    delete member.ride;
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
  if(![10,23].includes(progress.chapter)||!player.cargo)return input;
  const partner=[...all].find(unit=>unit!==player&&unit.online&&unit.cargo);
  if(!partner)return input;
  const dx=partner.x-player.x,dz=partner.z-player.z;
  if(Math.hypot(dx,dz)<1.65||input.x*dx+input.z*dz>=0)return {...input,jump:false};
  return {...input,x:0,z:0,jump:false};
}
