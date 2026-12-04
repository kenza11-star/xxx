import { activeScene, canWaystations, conversation, filmLines, guardian, guardianGoals, isStory, outcomes, sceneElapsed, storyMissions, storyStart, trust } from '../shared/story.js';
import { climate, isV3, missionDetails, rideObjectives } from '../shared/expansion.js';
import { atBench, constructionChapter, modules, onGrid, pieceId, recipes, resources, tickFootball } from '../shared/workshop.js';
import type { Gear, Module } from '../shared/workshop.js';
import { vehicles } from '../shared/vehicles.js';
import { NearbyRoom } from './nearby-room.js';
import { translator, translateTree, missionNotes } from './language.js';
import { floorBounds, labGate, labWalls, regionSolids } from '../shared/layout.js';
import { FrameClock } from './frame-rate.js';
import './style.css';
import type { Room } from 'colyseus.js';
import { allStations, campaignChapters, challengeKinds, chapters, colors, emotes, expressions, finales, raceRoute, regions, stationsFor, v2Notes } from '../shared/campaign.js';
import type { Station } from '../shared/campaign.js';
import { act, atCheckpoint, batteryCapacity, cooperativeDrive, liveStations, goal, loadProgress, locationChapter, nearby, neutral, newPlayer, newProgress, restartStory, stationPosition, travelChapters, tickRace } from '../shared/rules.js';
import type { Action, Drive, Player, Progress } from '../shared/rules.js';
import { checkpointPlayer, fixedStep, initPhysics, Physics } from '../shared/physics.js';
import { loadRobot } from './robot.js';
import { View } from './view.js';
import { Input } from './input.js';
import { prefsRead, readSave, soloSlots, writeSave } from './storage.js';
import type { Prefs, SoloSlot } from './storage.js';
import { audioFrame, audioOn, audioVolume, cue } from './audio.js';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const button=(id:string)=>el<HTMLButtonElement>(id);
const hide=(id:string,hidden:boolean)=>{el(id).hidden=hidden;};
const text=(id:string,value:string)=>{const element=el(id);value=tr(value);if(element.textContent!==value) element.textContent=value;};
const safe=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]!);
const prefs=prefsRead();
const tr=(value:string)=>translator(value,prefs.language);
const android=import.meta.env.MODE==='android';
const remoteDefault=(import.meta.env.VITE_MULTIPLAYER_URL as string|undefined) ||
  (android?'':import.meta.env.DEV?location.protocol+'//'+location.hostname+':2567':location.origin);
const verbs:Record<Station['verb'],string>={talk:'Talk',use:'Use',magnet:'Magnet',pulse:'Pulse',plate:'Close circuit',collect:'Recover',choose:'Choose',race:'Start race',build:'Fabricate',vehicle:'Drive',repair:'Repair',climb:'Climb',rest:'Rest',push:'Push',carry:'Pick up',deliver:'Insert battery'};
const keyLabel:Record<string,string>={KeyE:'E',KeyF:'F',Enter:'Enter',Space:'Space',KeyQ:'Q',KeyX:'X'};
const panelTitles:Record<string,[string,string]>={
  pause:['Expedition','Paused'],settings:['System setup','Settings'],multiplayer:['Expedition network','Multiplayer'],map:['House survey','World map'],
  journal:['Mission records','Journal'],inventory:['Equipment bay','Inventory'],customize:['Display calibration','Customize'],emotes:['Short-range comms','Signals'],
  workshop:['Equipment','Workshop'],garage:['Equipment','Vehicle garage'],help:['Field manual','Controls'],choice:['Final decision','The network'],ending:['Campaign complete','Homecoming'],overwrite:['Solo checkpoint','New expedition'], story:['Campaign','Chapters and saves'], dialogue:['Conversation','Dialogue'], gallery:['Field records','Archive and achievements'], 'replay-result':['Chapter replay','Chapter complete'],
};
let view:View,physics:Physics;
let ready=false;
let title=true;
let panel='';
let beforePanel:HTMLElement|null=null;
let slot:SoloSlot='solo';
const saves=new Map<SoloSlot,Progress>();
let save:Progress|null=null;
let replay:{chapter:number;elapsed:number}|null=null;
let dialogueSite:Station|null=null;
let wasFilm=false;
const film=()=>!title?activeScene(progress.story,locationChapter(progress),worldTime):undefined;
const endingInfo=()=>progress.story?.outcome?outcomes[progress.story.outcome]:finales[progress.ending||'connect'];
let saveReadable=true;
let progress=newProgress();
let player=newPlayer();
let others=new Map<string,Player>();
let room:Room|NearbyRoom|null=null;
let multiplayer=false;
let roomCode='';
let connecting=false;
let rejoinGeneration=0;
let awaitedFrame=false;
let lastTime=0;
const renderClock=new FrameClock();
let worldTime=0;
let frameBudget=0;
let netBudget=0;
let networkFrameAt=0;
let pendingJump=false;
let toastTimer=0;
let regionTimer=0;
let saveStatus='';
let mapRegion=0;
let buildKind:Module='charger',buildTurn=0,buildSlot='0,0';
let photo=false;
let workshopMessage='';
let trackedStation='';
let coopMessage='';
let nearbyMode:'wifi'|'bluetooth'|'online'='wifi';
let devices:{address:string;name:string}[]=[];
const localMultiplayer=android;
const displayedRegions=travelChapters(0).map(index=>chapters[index].region);

const input=new Input(prefs,()=>!title&&!panel&&ready&&!film(),code=>{
  if(!ready) return;
  if(film()){if(code==='Escape')perform({kind:'scene',id:'skip'});return;}
  if(panel==='replay-result'&&code==='Escape'){toTitle();return;}
  if(code==='Escape') {
    if(photo){photoMode(false);return;}
    if(panel) closePanel();
    else if(!title) openPanel('pause');
    return;
  }
  if(title||panel) return;
  if(code==='KeyP'){photoMode(!photo);return;}
  if(photo)return;
  if(code==='KeyB')openPanel('workshop');
  if(code===prefs.interact) interact();
  if(code==='KeyJ') openPanel('journal');
  if(code==='Minus') input.zoom(.55);
  if(code==='Equal') input.zoom(-.55);
  if(code==='KeyM') openPanel('map');
  if(code==='KeyI') openPanel('inventory');
  if(code==='KeyR') openPanel('emotes');
  if(code==='KeyC') input.orient();
});

function refreshLanguage(){
  document.documentElement.lang=prefs.language;
  translateTree(el('title'),tr);
  translateTree(el('world'),tr,true);
  translateTree(el('hud'),tr,true);
  translateTree(el('photo-bar'),tr);
  translateTree(el('cinematic'),tr);
  if(!title){hud();const region=regions[chapters[locationChapter(progress)].region];text('region-name',region.name);text('region-sub',region.subtitle);}
}
function notify(value:string) {
  if(!value) return;
  if(panel==='workshop'||panel==='garage'||panel==='customize')workshopMessage=value;
  if((panel==='workshop'||panel==='garage'||panel==='customize')&&el('workshop-status'))text('workshop-status',value);
  text('toast',value);hide('toast',false);
  window.clearTimeout(toastTimer);
  toastTimer=window.setTimeout(()=>hide('toast',true),5000);
  cue('notice');
}
function announceRegion(){
  const region=regions[chapters[locationChapter(progress)].region];
  text('region-tag',region.tag);text('region-name',region.name);text('region-sub',region.subtitle);
  const card=el('region-card');
  card.style.animation='none';
  void card.offsetHeight;
  card.style.animation='';
  hide('region-card',false);
  window.clearTimeout(regionTimer);
  regionTimer=window.setTimeout(()=>hide('region-card',true),2850);
  cue('region');
}
function hud() {
  const chapter=chapters[progress.chapter];
  const route=campaignChapters(progress.chapter);
  text('chapter',tr('CHAPTER')+' '+String(route.indexOf(progress.chapter)+1).padStart(2,'0')+' / '+String(route.length).padStart(2,'0'));
  text('mission-title',chapter.title);
  const scene=film();
  const chapterId=locationChapter(progress);
  const machine=guardian(chapterId,worldTime,progress.activated.includes(guardianGoals[chapterId]));
  const objective=progress.ending?'Expedition complete. Revisit districts from the world map.':chapter.hints[progress.step];
  text('objective',objective);
  hide('hazard-status',!machine||goal(progress)!==guardianGoals[chapterId]);
  if(machine)text('hazard-status',tr(machine.name)+' · '+tr(machine.active?'Wait / keep clear':'Contact safe'));
  hide('cinematic',!scene);
  document.body.classList.toggle('in-cinematic',!!scene);
  if(scene){
    const [speaker,first,second]=filmLines[scene.chapter-storyStart];
    const gone=sceneElapsed(scene,worldTime)>3.4;
    hide('film-caption',!prefs.subtitles);
    text('film-speaker',scene.outcome?'PIP-07':speaker);
    text('film-line',scene.outcome&&gone?outcomes[scene.outcome].text:gone?second:first);
    text('film-pause',scene.pausedAt===undefined?'Pause film':'Resume film');
  }
  if(wasFilm&&!scene&&progress.ending&&!panel){if(replay)finishReplay();else openPanel('ending');}
  wasFilm=!!scene;
  const charge=Math.round(player.battery/batteryCapacity(progress)*100);
  text('battery-value',charge+'%');el<HTMLMeterElement>('battery').value=charge;
  const site=nearby(progress,player,worldTime,[player,...others.values()]);
  const location=player.vehicle&&site?.verb!=='race'&&!vehicleStation(site?.id)?null:site;
  const pitchBall=progress.workshop?.football;
  const kick=locationChapter(progress)===18&&!player.vehicle&&Boolean(pitchBall&&pitchBall.remaining>0&&Math.hypot(pitchBall.x-player.x,pitchBall.z-player.z)<1.22);
  const circuit=player.race&&challengeKinds[player.race.station]==='puzzle'&&atCheckpoint(player,player.race);
  const release=!location&&player.cargo&&[10,23].includes(progress.chapter);
  const verb=kick?'Kick':circuit?'Activate checkpoint':location?verbs[location.verb]:player.vehicle?'Exit cart':release?'Release grip':'';
  hide('prompt',!verb||Boolean(panel)||!!scene);
  text('action-key',keyLabel[prefs.interact]);
  text('action-label',verb);
  text('action-name',kick?'Football':circuit?'Circuit Trial':release?'Reserve power cell':location?.label??(player.ride?vehicles[player.ride.kind].name:'RC Cart'));
  text('mission-step',progress.ending?'':(progress.step+1)+'/'+chapter.steps.length);
  text('touch-action',kick?'KICK':player.vehicle&&!location?'EXIT':location?location.verb==='pulse'?'PULSE':location.verb==='magnet'?'PULL':'ACT':'ACT');
  button('touch-action').disabled=!verb;
  hide('squad',!multiplayer);
  if(multiplayer) text('squad',room?(room instanceof NearbyRoom?'':tr('CODE')+' '+roomCode+' · ')+(1+[...others.values()].filter(p=>p.online).length)+'/4':'RECONNECTING…');
  const challenge=player.race??[...others.values()].find(unit=>unit.race?.mode==='relay')?.race;
  const scoreboard=locationChapter(progress)===18&&pitchBall&&pitchBall.remaining>0?pitchBall:undefined;
  hide('race-hud',!challenge&&!scoreboard);
  if(scoreboard)text('race-hud',tr('Football')+' · '+scoreboard.left+' – '+scoreboard.right+' · '+Math.ceil(scoreboard.remaining)+' s');
  if(challenge){
    const label=challenge.mode==='relay'?(challenge.gate%2?'Squad gate':'Starter gate'):(allStations().find(site=>site.id===challenge.station)?.label??'Gate');
    text('race-hud',tr(label)+' · '+(challenge.gate+1)+' / '+raceRoute(challenge.station).length+' · '+challenge.time.toFixed(1)+' s');
  }
}
async function persist(manual=false) {
  if(multiplayer||replay) return;
  const snapshot=loadProgress(progress), target=slot;
  try {
    await writeSave(snapshot,target);
    saves.set(target,snapshot);
    if(slot!==target)return;
    save=snapshot;
    button('continue').disabled=false;
    if(manual) notify('Checkpoint saved on this device.');
  } catch {
    saveReadable=false;saveStatus='Local storage is unavailable. Keep this tab open to retain your progress.';
    notify(saveStatus);
  }
}
function applyPrefs<K extends keyof Prefs>(key:K,value:Prefs[K]) {
  prefs[key]=value;
  try { localStorage.setItem('lu:prefs',JSON.stringify(prefs)); }
  catch { /* Keep settings for the current tab when persistent storage is unavailable. */ }
  document.body.classList.toggle('left-hand',prefs.leftHand);
  if(key==='quality') view?.setQuality(prefs.quality);
  if(key==='volume'||key==='music'||key==='effects'||key==='ambience')audioVolume(prefs.volume,prefs.music,prefs.effects,prefs.ambience);
  document.body.classList.toggle('large-subtitles',prefs.largeText);
  if(key==='color'||key==='expression'){
    player.color=prefs.color;player.expression=prefs.expression;appearance();
  }
}
function start(expedition:Progress) {
  audioOn(prefs.volume,prefs.music,prefs.effects,prefs.ambience);
  wasFilm=false;
  if(!multiplayer) {
    progress=loadProgress(expedition);
    physics.remove(player);
    player=checkpointPlayer(progress);
    player.color=prefs.color;player.expression=prefs.expression;
    physics.setChapter(locationChapter(progress));
    worldTime=physics.time=0;
    physics.reconcile(player);
  }
  title=false;
  hide('title',true);hide('hud',false);document.body.classList.add('in-game');
  input.orient();closePanel();hud();announceRegion();
}
function toTitle(){
  if(photo)photoMode(false);
  if(!multiplayer&&!title) void persist();
  const previous=room;
  room=null;multiplayer=false;roomCode='';others.clear();awaitedFrame=false;
  rejoinGeneration++;
  if(previous) {
    sessionStorage.removeItem('lu:rejoin');
    void previous.leave();
  }
  replay=null;wasFilm=false;hide('cinematic',true);document.body.classList.remove('in-cinematic');
  title=true;closePanel();hide('hud',true);hide('title',false);document.body.classList.remove('in-game');
  button('play').focus();
}
function perform(action:Action){
  if(multiplayer){if(room) room.send('action',action);return;}
  const beforeChapter=locationChapter(progress), before=JSON.stringify(progress);
  notify(act(progress,player,[player],action,physics.time));
  if(beforeChunk(beforeChapter)){
    physics.setChapter(locationChapter(progress));worldTime=physics.time;
    if(replay)finishReplay();
  }
  if(before!==JSON.stringify(progress)) void persist();
  if(progress.ending&&action.kind==='choose') openPanel('ending');
  if(panel==='workshop'||panel==='garage')renderPanel();
  hud();
}
function finishReplay(){
  if(!replay)return;
  const {chapter,elapsed}=replay;
  const time=Math.max(.01,Math.round(elapsed*100)/100);
  if(save?.story&&time<(save.story.best?.[chapter]??Infinity)){
    (save.story.best??={})[chapter]=time;
    void writeSave(save,slot).catch(()=>notify('Could not save the replay time.'));
  }
  openPanel('replay-result');
}
function beforeChunk(old:number){
  if(old===locationChapter(progress)) return false;
  input.clear();input.orient();trackedStation='';
  announceRegion();return true;
}
const vehicleStation=(id?:string)=>id!==undefined&&rideObjectives.includes(id);
function photoMode(active:boolean){
  photo=active;
  if(active)closePanel();
  input.clear();
  document.body.classList.toggle('photo-mode',active);
  hide('photo-bar',!active);
  hide('photo-save',android);
  hide('hud',active||title);
}
function interact(){
  if(title||panel||!ready||photo||film())return;
  const ball=progress.workshop?.football;
  if(locationChapter(progress)===18&&ball&&ball.remaining>0&&Math.hypot(player.x-ball.x,player.z-ball.z)<1.22){
    perform({id:'football',kind:'kick'});return;
  }
  const site=nearby(progress,player,worldTime,[player,...others.values()]);
  if(player.vehicle&&site?.verb!=='race'&&!vehicleStation(site?.id)){perform({id:'',kind:'exit'});return;}
  if(player.race&&challengeKinds[player.race.station]==='puzzle'&&atCheckpoint(player,player.race)){perform({id:'circuit-trial',kind:'checkpoint'});return;}
  if(!site){
    if(player.cargo&&[10,23].includes(progress.chapter))perform({id:'rescue-cell',kind:'release'});
    return;
  }
  if(conversation(site.id)&&goal(progress)===site.id&&!progress.ending){dialogueSite=site;openPanel('dialogue');return;}
  if(site.verb==='choose'&&goal(progress)===site.id&&!progress.ending){openPanel('choice');return;}
  perform({id:site.id,kind:site.verb});
  if(site.id==='builders-work'||site.id==='sky-workbench'||site.id==='story-workbench'||site.id.startsWith('base-')&&site.verb==='use')openPanel('workshop');
}

function choiceList(values:readonly string[],selected:number){
  return values.map((value,i)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+value+'</option>').join('');
}
function mapMarkup() {
  const id=displayedRegions[mapRegion],current=chapters[locationChapter(progress)].region;
  const same=id===current,region=regions[id];
  const dots=same?liveStations(progress,worldTime).filter(site=>(!site.secret||progress.workshop?.gear.includes('scanner'))&&!progress.collected.includes(site.id)):[];
  const marker=(x:number,z:number,ours:boolean)=>'<circle cx="'+x+'" cy="'+z+'" r="'+(ours?.34:.29)+'" fill="'+(ours?'#e9ead6':'#94bda6')+'"><title>'+(ours?'Your unit':'Squad unit')+'</title></circle>';
  const localLab=same&&locationChapter(progress)===12;
  const rects=[...regionSolids(id,same&&progress.activated.includes('base')).slice(4),...(localLab?[...labWalls,...(progress.activated.includes('lab-fuse')?[]:[labGate])]:[])].map(({p,size})=>'<rect x="'+(p[0]-size[0]/2)+'" y="'+(p[2]-size[2]/2)+'" width="'+size[0]+'" height="'+size[2]+'" fill="#5b6255"/>').join('');
  const pins=dots.map(site=>{
    const [x,,z]=stationPosition(progress,site.id,worldTime,[player,...others.values()])??site.p;
    return '<circle cx="'+x+'" cy="'+z+'" r=".33" fill="'+(site.id===trackedStation?'#91d9c5':site.id===goal(progress)?'#f1bc78':'#7e8979')+'"><title>'+safe(tr(site.label))+'</title></circle>';
  }).join('');
  const activities=dots.filter(site=>site.verb==='race'||site.verb==='repair'||site.verb==='vehicle');
  const tracking=same&&activities.length
    ?'<div class="map-links"><button data-track="">'+safe(tr('Track objective'))+'</button>'+activities.map(site=>'<button data-track="'+site.id+'" aria-pressed="'+(site.id===trackedStation)+'">'+safe(tr(site.label))+'</button>').join('')+'</div>':'';

  return '<div class="map-links">'+displayedRegions.map((key,i)=>'<button data-map="'+i+'" aria-pressed="'+(i===mapRegion)+'">'+safe(regions[key].name.replace('The ',''))+'</button>').join('')+'</div>'
    +'<div class="map-wrap"><svg role="img" aria-label="'+safe(region.name)+' floor plan" viewBox="-19.4 -16 38.8 32"><rect x="'+floorBounds.left+'" y="'+floorBounds.back+'" width="'+(floorBounds.right-floorBounds.left)+'" height="'+(floorBounds.front-floorBounds.back)+'" fill="#27362a" stroke="#71806c" stroke-width=".1"/>'
    +'<path d="M-11 0h22M0-12v23M-11-6h22M-11 6h22" fill="none" stroke="#65735d" stroke-opacity=".38" stroke-width=".07" stroke-dasharray=".3 .25"/>'+rects+pins+
    (same?marker(player.x,player.z,true)+[...others.values()].filter(p=>p.online).map(p=>marker(p.x,p.z,false)).join(''):'')+'</svg></div><p>'+safe(tr(region.subtitle))+(same?' · '+tr('Amber marks your current objective.'):'')+'</p>'+
    (progress.ending&&!same?'<button data-action="travel">Travel to '+safe(region.name.replace(/^The /,''))+'</button>':'')+tracking;
}
function renderPanel(){
  drawPanel();
  translateTree(el('panel-content'),tr);
}
function drawPanel(){
  const content=el('panel-content');
  el('close').setAttribute('aria-label',tr('Close'));
  hide('close',panel==='replay-result');
  const [tag,heading]=panelTitles[panel];
  text('panel-tag',tag);text('panel-title',panel==='ending'&&progress.ending?endingInfo().title:heading);
  const makeButton=(name:string,actName:string,primary=false)=>'<button '+(primary?'class="primary" ':'')+'data-action="'+actName+'">'+name+'</button>';
  const nav=(name:string,id:string)=>'<button data-panel="'+id+'">'+name+'</button>';
  if(panel==='multiplayer'){
    const tabs='<div class="network-tabs network-tabs-v2">'+(['wifi','bluetooth','online'] as const).map((link,i)=>
      '<button data-link="'+link+'" aria-pressed="'+(nearbyMode===link)+'">'+['Wi-Fi / hotspot','Bluetooth','Online'][i]+'</button>').join('')+'</div>';
    if(localMultiplayer&&nearbyMode!=='online'){
      content.innerHTML=tabs+
        (nearbyMode==='wifi'
          ?'<p>Connect both phones to the same Wi-Fi or hotspot. The host shares its room code from Pause.</p>'
          :'<p>Pair the phones in Android Bluetooth settings before joining. The host creates the room first.</p>')+
        '<button class="primary" data-action="nearby-host">Host nearby game</button>'+
        (nearbyMode==='wifi'
          ?'<form id="nearby-join" class="panel-row"><label class="grow">Room code<input id="nearby-code" placeholder="192.168.1.4:42000/123456" spellcheck="false" required></label><button>Join room</button></form>'
          :'<button data-action="nearby-scan">List paired phones</button>'+
            '<label>Paired phone<select id="nearby-device">'+devices.map(d=>'<option value="'+safe(d.address)+'">'+safe(d.name)+'</option>').join('')+'</select></label>'+
            '<button data-action="nearby-join"'+(devices.length?'':' disabled')+'>Join room</button>')+
        '<p class="form-status" id="connection-status" role="status"></p>';
      el('nearby-join')?.addEventListener('submit',event=>{event.preventDefault();void connectNearby(false);});
      text('connection-status',coopMessage);
      return;
    }
    content.replaceChildren(el<HTMLTemplateElement>('multiplayer-template').content.cloneNode(true));
    if(localMultiplayer)content.insertAdjacentHTML('afterbegin',tabs);
    const address=el<HTMLInputElement>('server-address');
    address.value=localStorage.getItem('lu:server')||remoteDefault;
    address.addEventListener('input',()=>{
      hide('resume-room',!localStorage.getItem('lu:expedition:'+address.value.trim().replace(/\/$/,'')));
    });
    hide('resume-room',!localStorage.getItem('lu:expedition:'+address.value.trim().replace(/\/$/,'')));
    hide('reconnect',!sessionStorage.getItem('lu:rejoin'));
    el<HTMLFormElement>('join-form').addEventListener('submit',event=>{
      event.preventDefault();void connect('join');
    });
    text('connection-status',coopMessage);
    return;
  }
  if(panel==='replay-result'&&replay){
    content.innerHTML='<p>'+safe(tr(chapters[replay.chapter].title))+'</p><div class="metrics"><div class="metric">'+replay.elapsed.toFixed(2)+' s</div></div>'+makeButton('Main menu','title',true);
    return;
  }
  if(panel==='dialogue'&&dialogueSite){
    const chat=conversation(dialogueSite.id);
    if(!chat){content.textContent='';return;}
    const unavailable=!multiplayer&&dialogueSite.id==='story-end'&&!canWaystations(progress.story!,progress.collected);
    content.innerHTML='<div class="eyebrow">'+safe(chat.speaker)+'</div><p>'+safe(tr(chat.line))+'</p><div class="dialogue-options">'+
      chat.options.map(([value,label])=>'<button '+(value==='waystations'&&unavailable?'disabled title="Recover the charter and earn FIN’s and UNIT ZERO’s trust" ':'')+'data-dialogue="'+value+'">'+safe(tr(label))+'</button>').join('')+'</div>'+
      (unavailable?'<p class="form-status">The waystations need the charter, FIN’s trust and the unedited archive.</p>':'');
    return;
  }
  if(panel==='story'){
    const current=title?save:progress;
    const buttons=title?'<div class="panel-row">'+soloSlots.map((id,i)=>'<button data-save-slot="'+id+'" aria-pressed="'+(id===slot)+'">Slot '+(i+1)+'<small>'+safe(saves.has(id)?chapters[saves.get(id)!.chapter].title:'Empty')+'</small></button>').join('')+'</div>':'';
    content.innerHTML=buttons+(title?'<div class="panel-row">'+(save?makeButton('Continue','continue',true)+makeButton('New campaign','restart') : makeButton('Start campaign','new-solo',true)+makeButton('Start V3 expedition','new-v3'))+'</div>':'')+
      '<ol class="chapter-select">'+storyMissions.map(({title},index)=>{
        const chapter=index+storyStart;
        const best=current?.story?.best?.[chapter];
        return '<li><span>'+safe(tr(title))+(best?'<small> · '+best.toFixed(2)+' s</small>':'')+'</span>'+(current?.story?.completed.includes(chapter)&&!multiplayer?'<button data-replay="'+chapter+'">Replay</button>':'')+'</li>';
      }).join('')+'</ol>'+
      (current?.ending&&current.story&&!multiplayer?makeButton('New Game Plus','plus'):'')+
      (!title&&!multiplayer&&progress.story?makeButton('Replay film','film-replay'):'');
    return;
  }
  if(panel==='gallery'){
    const entries=allStations().filter((site,i,sites)=>site.secret&&progress.collected.includes(site.id)&&sites.findIndex(other=>other.id===site.id)===i);
    content.innerHTML='<h3>Achievements</h3><ul>'+
      [['First Light',progress.activated.includes('hatch')],['Rescue Crew',progress.activated.includes('rescue-dock')],['House Historian',entries.length>=5],['Leave a Light On',progress.story?.outcomes.includes('waystations')]].map(([label,earned])=>'<li>'+safe(tr(String(label)))+' · '+(earned?'Earned':'Locked')+'</li>').join('')+'</ul>'+
      '<h3>Archive logs</h3>'+(entries.length?'<ol>'+entries.map(site=>'<li><strong>'+safe(tr(site.label))+'</strong><p>'+safe(tr(site.text??''))+'</p></li>').join('')+'</ol>':'<p>Archive logs appear here when recovered.</p>');
    return;
  }
  if(panel==='pause'){
    content.innerHTML='<p>'+ (multiplayer?'Room '+safe(roomCode)+' · The expedition keeps running.':'Your solo expedition is paused.')+'</p><div class="panel-row">'+
      makeButton('Resume','close',true)+(multiplayer?(roomCode==='Bluetooth'?'':makeButton('Copy room code','copy')+(room instanceof NearbyRoom?'':makeButton('Copy invitation','invite'))):(replay?'<span>Chapter replay</span>':makeButton('Save checkpoint','save')+makeButton('Load checkpoint','reload')))+
      '</div><div class="panel-row">'+nav('Settings','settings')+nav('Customize','customize') +nav('Journal','journal')+nav('Chapters','story')+nav('Controls','help')+(progress.workshop?nav('Workshop','workshop')+nav('Vehicle garage','garage'):'')+makeButton('Photo mode','photo')+'</div>'+makeButton('Main menu','title')+
      '<p class="form-status" id="pause-status" role="status"></p>';
    return;
  }
  if(panel==='workshop'||panel==='garage'){
    const save=progress.workshop;
    if(!save){content.innerHTML='<p>'+safe(tr('Start a newer campaign to use this workshop.'))+'</p>';return;}
    const materials=resources.map(key=>'<div class="metric">'+save.bag[key]+' '+safe(tr(key))+'</div>').join('');
    const cost=(value:Record<string,number>)=>resources.filter(key=>value[key]>0).map(key=>value[key]+' '+tr(key)).join(' · ');
    if(panel==='garage'){
      content.innerHTML='<p id="workshop-status" role="status">'+safe(tr(workshopMessage))+'</p><div class="panel-row">'+['Copper','Glacier','Moss','Slate'].map((name,index)=>'<button data-v3="paint" data-id="'+index+'" aria-pressed="'+(index===save.paint)+'">'+safe(tr(name))+'</button>').join('')+'</div>'+
        '<p>'+safe(tr('Kart, truck, skiff and Paperwing have a passenger seat. Hold Jump to climb in the drone or aircraft. Release throttle to brake.'))+'</p>'+
        '<ul>'+Object.values(vehicles).map(vehicle=>'<li>'+safe(tr(vehicle.name))+'</li>').join('')+'</ul>';
      return;
    }
    const bench=atBench(progress,player,locationChapter(progress));
    const actions='<div class="panel-row">'+
      '<button data-v3="process"'+(bench?'':' disabled')+'>Process scrap</button>'+
      (save.gear.includes('toolkit')?'<button data-v3="kit">Use repair kit</button>':'')+
      '<button data-v3="access" data-id="'+(save.access==='team'?'host':'team')+'">'+safe(tr(save.access==='team'?'Team can spend':'Host can spend'))+'</button></div>';
    const list=Object.entries(recipes).map(([key,recipe])=>'<div class="workshop-row"><div><strong>'+safe(tr(recipe.name))+'</strong><small>'+safe(tr(recipe.detail))+'</small></div>'+
      '<button data-v3="craft" data-id="'+key+'"'+(!bench||progress.chapter<recipe.chapter||save.gear.includes(key as Gear)?' disabled':'')+'>'+
      safe(tr(save.gear.includes(key as Gear)?'Equipped':progress.chapter<recipe.chapter?'Locked':'Craft'))+'<small>'+safe(cost(recipe.cost))+'</small></button></div>').join('');
    let building='';
    if(constructionChapter(locationChapter(progress))){
      const width=save.expanded?4:3;
      const cells=Array.from({length:width*width},(_,i)=>{
        const col=i%width,row=Math.floor(i/width),key=col+','+row,occupied=save.pieces.find(piece=>piece.col===col&&piece.row===row);
        return '<button data-build-slot="'+key+'" aria-pressed="'+(buildSlot===key)+'" title="'+safe(occupied?tr(modules[occupied.kind].name):tr('Empty tile'))+'">'+
          (occupied?safe(tr(modules[occupied.kind].name)):String(col+1)+' · '+String(row+1))+'</button>';
      }).join('');
      const storage=save.pieces.filter(p=>p.kind==='storage').find(p=>{
        const [x,,z]=onGrid(p);return Math.hypot(x-player.x,z-player.z)<2.1;
      });
      building='<h3>'+safe(tr('Construction grid'))+'</h3><div class="base-grid" style="--tiles:'+width+'">'+cells+'</div>'+
        '<div class="panel-row"><label class="grow">Module<select id="base-kind">'+Object.entries(modules).map(([key,value])=>'<option value="'+key+'"'+(key===buildKind?' selected':'')+'>'+safe(tr(value.name))+'</option>').join('')+'</select></label>'+
        '<label>Rotation<select id="base-turn">'+[0,1,2,3].map(turn=>'<option value="'+turn+'"'+(turn===buildTurn?' selected':'')+'>'+turn*90+'°</option>').join('')+'</select></label></div>'+
        '<p>'+safe(tr(modules[buildKind].detail))+' · '+safe(cost(modules[buildKind].cost))+'</p>'+
        '<div class="panel-row"><button class="primary" data-v3="place"'+(bench?'':' disabled')+'>Place module</button><button data-v3="remove"'+(bench?'':' disabled')+'>Reclaim tile</button>'+
        '<button data-v3="expand"'+(!bench||save.expanded?' disabled':'')+'>Expand grid</button></div>'+
        (storage?'<div class="panel-row"><button data-v3="store" data-id="'+pieceId(storage)+'">Store alloy</button><button data-v3="withdraw" data-id="'+pieceId(storage)+'">Withdraw alloy</button><span>'+save.stored+'</span></div>':'')+
        '<p>'+safe(tr('Best football score'))+' · '+save.goals+'</p>';
    }
    content.innerHTML='<div class="metrics">'+materials+'</div>'+
      '<p id="workshop-status" role="status">'+safe(tr(workshopMessage||(bench?'':'Move closer to a workbench.')))+'</p>'+
      actions+building+'<h3>'+safe(tr('Equipment recipes'))+'</h3>'+list;
    return;
  }
  if(panel==='settings'){
    content.innerHTML='<div class="settings-pair"><label>Language<select data-pref="language">'+
      '<option value="id"'+(prefs.language==='id'?' selected':'')+'>Bahasa Indonesia</option><option value="en"'+(prefs.language==='en'?' selected':'')+'>English</option></select></label>'+
      '<label>Frame rate <output id="fps-current">—</output><select data-pref="fps" aria-label="Frame rate">'+[30,60,0].map(rate=>'<option value="'+rate+'"'+(prefs.fps===rate?' selected':'')+'>'+(rate?rate+' FPS':'Unlimited')+'</option>').join('')+'</select></label></div>'+
      '<label>Graphics preset<select data-pref="quality">'+choiceList(['Low','Medium','High','Ultra'],prefs.quality)+'</select></label>'+
      '<label>Camera sensitivity<input type="range" data-pref="sensitivity" min=".35" max="2.2" step=".05" value="'+prefs.sensitivity+'"></label>'+
      ([['volume','Master volume'],['music','Music'],['effects','Sound effects'],['ambience','Ambience']] as const).map(([key,label])=>'<label>'+label+'<input type="range" data-pref="'+key+'" min="0" max="1" step=".05" value="'+prefs[key]+'"></label>').join('')+
      ([['subtitles','Cinematic subtitles'],['largeText','Large subtitle text'],['reducedMotion','Reduced camera motion']] as const).map(([key,label])=>'<label><span>'+label+' <input type="checkbox" data-pref="'+key+'" '+(prefs[key]?'checked':'')+'></span></label>').join('')+
      '<div class="panel-row"><label class="grow">Interact<select data-pref="interact">'+['KeyE','KeyF','Enter'].map(key=>'<option value="'+key+'"'+(prefs.interact===key?' selected':'')+'>'+keyLabel[key]+'</option>').join('')+'</select></label>'+
      '<label class="grow">Jump<select data-pref="jump">'+['Space','KeyQ','KeyX'].map(key=>'<option value="'+key+'"'+(prefs.jump===key?' selected':'')+'>'+keyLabel[key]+'</option>').join('')+'</select></label></div>'+
      '<label class="panel-row"><span>Left-handed touch layout <input data-pref="leftHand" type="checkbox" '+(prefs.leftHand?'checked':'')+'></span></label>'+
      '<div class="panel-row">'+nav('Customize robot','customize')+nav('View controls','help')+'</div>';
    return;
  }
  if(panel==='customize'){
    content.innerHTML=(progress.workshop?'<p id="workshop-status" role="status">'+safe(tr(workshopMessage))+'</p><div class="panel-row"><button data-v3="finish" data-id="0">Original finish</button><button data-v3="finish" data-id="1">Patina</button><button data-v3="finish" data-id="2">Copper finish</button></div>':'')+'<label>Display color<select data-pref="color">'+choiceList(colors,prefs.color)+'</select></label>'+
      '<label>Screen expression<select data-pref="expression">'+choiceList(expressions,prefs.expression)+'</select></label>';
    return;
  }
  if(panel==='help'){
    content.innerHTML='<ul><li><strong>Move:</strong> WASD or arrow keys. Hold Shift to sprint.</li><li><strong>Look:</strong> Drag to orbit, scroll to zoom, or press C to reset.</li><li><strong>Jump:</strong> '+keyLabel[prefs.jump]+'.</li><li><strong>Use the nearby action:</strong> '+keyLabel[prefs.interact]+' activates the indicated tool, terminal, or conversation.</li><li><strong>Touch:</strong> Use the stick to move and drag the right side to look. Pinch or swipe the zoom bar to change distance.</li><li><strong>Field panels:</strong> M map, J journal, I inventory, R signals, Esc pause.</li></ul>';
    return;
  }
  if(panel==='map'){content.innerHTML=mapMarkup();return;}
  if(panel==='journal'){
    const story=storyMissions[progress.chapter-storyStart];
    const note=story?.story??(missionDetails[progress.chapter]??v2Notes[progress.chapter]??missionNotes[progress.chapter])?.[progress.step]??'';

    const found=Object.values(regions).flatMap(region=>region.stations).filter(site=>site.secret&&progress.collected.includes(site.id));
    const chaptersList=campaignChapters(progress.chapter).map(i=>({i,chapter:chapters[i]})).map(({chapter,i})=>'<li class="'+(i<progress.chapter||progress.ending?'journal-done':'')+'" aria-current="'+(i===progress.chapter&&!progress.ending)+'">'+safe(chapter.title)+'</li>').join('');
    const archives=found.length?'<ul>'+found.map(site=>'<li>'+safe(site.text??site.label)+'</li>').join('')+'</ul>':'<p>Explore beyond the marked route to find archive logs.</p>';
    content.innerHTML='<ol>'+chaptersList+'</ol><p class="status-line">'+safe(progress.ending?endingInfo().title:chapters[progress.chapter].hints[progress.step])+'</p>'+
      (progress.ending?makeButton('Read ending','ending'):'<p class="mission-detail">'+safe(tr(note))+'</p>')+(story?'<p><strong>Optional:</strong> '+safe(tr(story.optional))+'</p><p>Community trust · '+trust(progress.story!)+' / 3</p><div class="panel-row">'+nav('Archive and achievements','gallery')+nav('Chapters','story')+'</div>':'<strong>Archive logs '+found.length+' / 6</strong>'+archives);
    return;
  }
  if(panel==='inventory'){
    const scores=Object.entries(progress.records);
    content.innerHTML='<div class="metrics"><div class="metric">'+progress.scrap+' SCRAP</div><div class="metric">'+progress.upgrades+'/3 UPGRADES</div></div>'+
      '<p><strong>Magnet</strong> moves metal cores and weights. <strong>Pulse</strong> powers circuits. Fabricators and repair terminals spend scrap.</p>'+(player.cargo?'<p>Carrying a spare battery.</p>':'')+''+
      '<div class="panel-row">'+nav('Customize robot','customize')+'</div><strong>Race times</strong>'+
      (scores.length?'<ul>'+scores.map(([key,time])=>'<li>'+safe((allStations().find(site=>key.startsWith(site.id+'-'))?.label??'Circuit')+' / '+key.split('-').at(-1))+' · '+time!.toFixed(2)+' s</li>').join('')+'</ul>':'<p>Find a race flag to set a time.</p>');
    return;
  }
  if(panel==='emotes'){content.innerHTML='<p>Send a preset signal or change your robot’s pose.</p><div class="panel-row">'+emotes.map((signal,i)=>makeButton(signal,'signal-'+i)).join('')+'</div>';return;}
  if(panel==='choice'){content.innerHTML='<p>The house can share a network again, or each unit can go its own way. What will you choose?</p><div class="panel-row">'+makeButton('Reconnect the network','connect-choice',true)+makeButton('Let the units go free','free-choice')+'</div>';return;}
  if(panel==='ending'&&progress.ending){content.innerHTML='<p>'+safe(endingInfo().text)+'</p><div class="panel-row">'+makeButton('Keep exploring','close',true)+makeButton('Main menu','title')+'</div>';return;}
  if(panel==='overwrite') content.innerHTML='<p>Starting again will replace the local solo checkpoint.</p><div class="panel-row">'+makeButton('Start new game','new-solo',true)+makeButton('Start V3 expedition','new-v3')+makeButton('Keep checkpoint','close')+'</div>';
}
function openPanel(name:string){
  if(!panel) beforePanel=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(name==='map') mapRegion=displayedRegions.indexOf(chapters[locationChapter(progress)].region);
  panel=name;
  input.clear();renderPanel();hide('overlay',false);
  (el('close').hidden?el('panel-content').querySelector('button'):el('close'))?.focus();
  if(!title) hud();
}
function closePanel(){
  if(!panel) return;
  panel='';hide('overlay',true);
  beforePanel?.focus();beforePanel=null;
  if(!title) hud();
}
function connectionStatus(message:string) {
  coopMessage=message;
  if(panel==='multiplayer') text('connection-status',message);
}
interface Frame { progress:Progress; players:Record<string,Player>; time:number }
function appearance() {
  if(room) room.send('appearance',{color:prefs.color,expression:prefs.expression});
}
function setRoom(active:Room|NearbyRoom,address:string,generation:number){
  room=active;
  roomCode=active.roomId;
  multiplayer=true;
  awaitedFrame=true;
  if(!(active instanceof NearbyRoom)) sessionStorage.setItem('lu:rejoin',JSON.stringify({token:active.reconnectionToken,address}));
  active.onMessage('expedition',(key:string)=>{
    if(typeof key==='string'&&/^[0-9a-f]{48}$/.test(key)) localStorage.setItem('lu:expedition:'+address,key);
  });
  let nearbySaved='';
  active.onMessage('frame',(frame:Frame)=>{
    if(room!==active) return;
    const own=frame.players[active.sessionId];
    if(!own) return;
    const oldChapter=locationChapter(progress), oldEnding=progress.ending;
    const previousWorkshop=JSON.stringify(progress.workshop?.bag)+JSON.stringify(progress.workshop?.pieces)+JSON.stringify(progress.workshop?.gear)+progress.workshop?.expanded+progress.workshop?.access+progress.workshop?.stored+progress.workshop?.paint+progress.workshop?.finish;
    progress=frame.progress;
    if((panel==='workshop'||panel==='garage'||panel==='customize')&&previousWorkshop!==JSON.stringify(progress.workshop?.bag)+JSON.stringify(progress.workshop?.pieces)+JSON.stringify(progress.workshop?.gear)+progress.workshop?.expanded+progress.workshop?.access+progress.workshop?.stored+progress.workshop?.paint+progress.workshop?.finish)renderPanel();
    if(active instanceof NearbyRoom&&active.sessionId==='host') {
      const snapshot=JSON.stringify(loadProgress(progress));
      if(snapshot!==nearbySaved) {
        nearbySaved=snapshot;
        void writeSave(loadProgress(progress),'nearby').catch(()=>{});
      }
    }
    others=new Map(Object.entries(frame.players).filter(([id])=>id!==active.sessionId));
    worldTime=frame.time;
    networkFrameAt=performance.now();
    if(title||awaitedFrame||oldChapter!==locationChapter(progress)) {
      physics.remove(player);
      player=own;
      physics.setChapter(locationChapter(progress));
      if(!title&&oldChapter!==locationChapter(progress)){closePanel();beforeChunk(oldChapter);}
      if(title) start(progress);
      awaitedFrame=false;
    } else {
      const dx=own.x-player.x,dy=own.y-player.y,dz=own.z-player.z;
      const snap=Math.hypot(dx,dy,dz)>.64;
      const pos={x:snap?own.x:player.x+dx*.17,y:snap?own.y:player.y+dy*.17,z:snap?own.z:player.z+dz*.17};
      const local={yaw:player.yaw,grounded:player.grounded,motion:player.motion,speed:player.speed};
      if(!own.ride)delete player.ride;
      Object.assign(player,own,pos,snap?{}:local);
      if(snap) physics.reconcile(player);
    }
    physics.time=frame.time;
    if(!oldEnding&&progress.ending&&!film()) openPanel('ending');
    hud();
  });
  active.onMessage('notice',(message:{text:string})=>{if(room===active)notify(message.text);});
  active.onLeave(code=>{
    if(room!==active||generation!==rejoinGeneration) return;
    room=null;
    input.clear();
    if(active instanceof NearbyRoom){
      toTitle();openPanel('multiplayer');connectionStatus('nearby-disconnected');
      return;
    }
    if(code!==4000) {
      notify('Connection interrupted. Rejoining the expedition…');
      void retry(address,active.reconnectionToken,generation);
    }
  });
  active.send('hello');
  appearance();
}
async function retry(address:string,token:string,generation:number){
  for(let attempt=0;attempt<7&&rejoinGeneration===generation;attempt++){
    await new Promise<void>(resolve=>window.setTimeout(resolve,1000+attempt*480));
    if(rejoinGeneration!==generation)return;
    try {
      const {Client}=await import('colyseus.js');
      const joined=await new Client(address).reconnect(token);
      if(rejoinGeneration!==generation){void joined.leave();return;}
      setRoom(joined,address,generation);notify('Reconnected to '+joined.roomId);return;
    } catch { /* Try again while the room holds this seat. */ }
  }
  if(rejoinGeneration!==generation)return;
  toTitle();
  sessionStorage.removeItem('lu:rejoin');
  openPanel('multiplayer');connectionStatus('The reconnect window expired. Join with your room code or resume the saved expedition.');
}
async function connectNearby(host:boolean){
  if(connecting||!ready||nearbyMode==='online')return;
  const address=host?'':nearbyMode==='wifi'?el<HTMLInputElement>('nearby-code').value.trim():el<HTMLSelectElement>('nearby-device').value;
  if(!host&&nearbyMode==='wifi'&&!/^\d{1,3}(\.\d{1,3}){3}:\d{1,5}\/\d{6}$/.test(address)){
    connectionStatus('nearby-code');return;
  }
  connecting=true;connectionStatus('Connecting…');
  const generation=++rejoinGeneration;
  try {
    const previous=host?await readSave('nearby').catch(()=>null):null;
    const joined=await NearbyRoom.open(nearbyMode,host,address,previous??undefined);
    if(generation!==rejoinGeneration){void joined.leave();return;}
    setRoom(joined,'',generation);
  } catch(error) {
    if(generation===rejoinGeneration)connectionStatus(error instanceof Error?error.message:'nearby-connection');
  } finally {connecting=false;}
}
window.addEventListener('little-units-nearby',event=>{
  const value=(event as CustomEvent<{kind:string;value:string;ticket:number}>).detail;
  if(value.kind==='devices'){
    try {devices=JSON.parse(value.value);}catch {devices=[];}
    if(panel==='multiplayer')renderPanel();
    if(!devices.length)connectionStatus('nearby-no-devices');
  }
  if(value.kind==='error'&&value.ticket===-1)connectionStatus(value.value);
});
async function connect(kind:'host'|'join'|'resume-room'|'reconnect'){
  if(connecting||!ready)return;
  audioOn(prefs.volume,prefs.music,prefs.effects,prefs.ambience);
  let address=el<HTMLInputElement>('server-address').value.trim().replace(/\/$/,'')||remoteDefault;
  let token='';
  if(kind==='reconnect'){
    const saved=JSON.parse(sessionStorage.getItem('lu:rejoin')||'null') as {address:string;token:string}|null;
    if(!saved){connectionStatus('No suspended room on this device.');return;}
    address=saved.address;token=saved.token;
  }
  if(!address){connectionStatus('Enter the address of the multiplayer server.');return;}
  if(!/^https?:\/\//i.test(address)&&!/^wss?:\/\//i.test(address)){
    connectionStatus('Enter the host address including http:// or https://.');return;
  }
  if(location.protocol==='https:'&&/^(http|ws):/i.test(address)){
    connectionStatus('This page needs an HTTPS or WSS server. For hotspot play, open the host’s HTTP game page.');return;
  }
  connecting=true;connectionStatus('Connecting…');
  const generation=++rejoinGeneration;
  try {
    const {Client}=await import('colyseus.js');
    const client=new Client(address);
    const joined=kind==='join'?await client.joinById(el<HTMLInputElement>('room-code').value.trim()):
      kind==='reconnect'?await client.reconnect(token):
        await client.create('expedition',kind==='resume-room'?{resumeKey:localStorage.getItem('lu:expedition:'+address)}:{});
    localStorage.setItem('lu:server',address);
    setRoom(joined,address,generation);
    connectionStatus('Room '+joined.roomId+' ready.');
  } catch (error) {
    connectionStatus('Connection failed. '+(error instanceof Error?error.message:'Check the server address and room code.'));
  } finally {connecting=false;}
}
document.addEventListener('click',event=>{
  const target=(event.target as Element).closest<HTMLButtonElement>('button');
  if(!target||target.disabled)return;
  if(target.dataset.link==='wifi'||target.dataset.link==='bluetooth'||target.dataset.link==='online'){
    if(connecting)return;
    nearbyMode=target.dataset.link;coopMessage='';renderPanel();return;
  }
  if(target.dataset.buildSlot!==undefined){buildSlot=target.dataset.buildSlot;renderPanel();return;}
  if(target.dataset.v3){
    const kind=target.dataset.v3,id=target.dataset.id??'';
    const localTarget=kind==='place'?buildKind:id;
    const choice=kind==='place'||kind==='remove'?buildSlot+','+buildTurn:kind==='access'||kind==='finish'||kind==='paint'?id:undefined;
    perform({id:localTarget,kind,choice});
    return;
  }
  if(target.dataset.dialogue!==undefined&&dialogueSite){
    const site=dialogueSite;closePanel();perform({id:site.id,kind:site.verb,choice:target.dataset.dialogue});return;
  }
  if(target.dataset.saveSlot!==undefined&&title){
    const selected=soloSlots.find(id=>id===target.dataset.saveSlot);
    if(selected){slot=selected;save=saves.get(slot)??null;button('continue').disabled=!save;renderPanel();}
    return;
  }
  if(target.dataset.replay!==undefined&&!multiplayer){
    const source=title?save:progress;
    const edition=source&&restartStory(source,Number(target.dataset.replay));
    if(edition){replay={chapter:edition.chapter,elapsed:0};start(edition);}
    return;
  }
  if(target.dataset.track!==undefined){trackedStation=target.dataset.track;closePanel();return;}
  if(target.dataset.map!==undefined){mapRegion=Number(target.dataset.map);renderPanel();return;}
  const panelName=target.dataset.panel;
  if(panelName){audioOn(prefs.volume,prefs.music,prefs.effects,prefs.ambience);cue('select');openPanel(panelName);return;}
  const name=target.dataset.action;
  if(!name)return;
  if(name==='play'){if(save)openPanel('story');else start(newProgress());return;}
  if(name==='restart'){openPanel('overwrite');return;}
  if(name==='plus'){
    const source=title?save:progress, next=source&&restartStory(source);
    if(next){replay=null;start(next);void persist();}
    return;
  }
  if(name==='film-pause'||name==='film-skip'||name==='film-replay'){
    if(panel)closePanel();
    perform({kind:'scene',id:name==='film-pause'?(film()?.pausedAt===undefined?'pause':'resume'):name.slice(5)});
    return;
  }
  if(name==='continue'&&save){start(save);return;}
  if(name==='new-solo'||name==='new-v3'){start(newProgress(name==='new-v3'?3:4));void persist();return;}
  if(name==='interact'){interact();return;}
  if(name==='photo'){photoMode(true);return;}
  if(name==='photo-exit'){photoMode(false);return;}
  if(name==='photo-save'){view.capture();return;}
  if(name==='invite'){
    const url=new URL(location.href);url.search='';url.searchParams.set('room',roomCode);
    if(navigator.clipboard)void navigator.clipboard.writeText(url.toString()).then(()=>text('pause-status','Invitation copied.')).catch(()=>text('pause-status',url.toString()));
    else text('pause-status',url.toString());
    return;
  }
  if(name==='close'){closePanel();return;}
  if(name==='title'){toTitle();return;}
  if(name==='save'){void persist(true).then(()=>text('pause-status',saveReadable?'Checkpoint saved.':saveStatus));return;}
  if(name==='reload'){
    void readSave(slot).then(value=>value?start(value):text('pause-status','No checkpoint yet.')).catch(()=>text('pause-status','Could not read the checkpoint.'));
    return;
  }
  if(name==='copy'){
    if(room instanceof NearbyRoom&&window.LittleUnitsNearby){
      window.LittleUnitsNearby.copyCode(roomCode);
      text('pause-status','Room code copied.');
    } else if(navigator.clipboard) void navigator.clipboard.writeText(roomCode).then(()=>text('pause-status','Room code copied.')).catch(()=>text('pause-status','Room code: '+roomCode));
    else text('pause-status','Room code: '+roomCode);
    return;
  }
  if(name==='nearby-host'||name==='nearby-join'){void connectNearby(name==='nearby-host');return;}
  if(name==='nearby-scan'){window.LittleUnitsNearby?.paired();return;}
  if(name==='host'||name==='resume-room'||name==='reconnect'){void connect(name);return;}
  if(name==='travel'){closePanel();perform({id:String(travelChapters(progress.chapter)[mapRegion]),kind:'travel'});return;}
  if(name==='ending'){openPanel('ending');return;}
  if(name==='connect-choice'||name==='free-choice'){closePanel();perform({id:goal(progress),kind:'choose',choice:name==='connect-choice'?'connect':'free'});return;}
  if(name.startsWith('signal-')){closePanel();perform({id:emotes[Number(name.slice(7))],kind:'emote'});}
});
el('panel-content').addEventListener('input',event=>{
  const target=event.target as HTMLInputElement|HTMLSelectElement;
  if(target.id==='base-kind'&&Object.hasOwn(modules,target.value)){buildKind=target.value as Module;renderPanel();return;}
  if(target.id==='base-turn'){buildTurn=Number(target.value);return;}
  switch(target.dataset.pref) {
    case 'fps':applyPrefs('fps',target.value==='60'?60:target.value==='0'?0:30);window.LittleUnitsNearby?.frameRate(prefs.fps);break;
    case 'language':applyPrefs('language',target.value==='id'?'id':'en');refreshLanguage();renderPanel();break;
    case 'quality':applyPrefs('quality',Number(target.value));break;
    case 'volume':case 'music':case 'effects':case 'ambience':applyPrefs(target.dataset.pref,Number(target.value));break;
    case 'subtitles':case 'largeText':case 'reducedMotion':applyPrefs(target.dataset.pref,(target as HTMLInputElement).checked);break;
    case 'sensitivity':applyPrefs('sensitivity',Number(target.value));break;
    case 'color':applyPrefs('color',Number(target.value));break;
    case 'expression':applyPrefs('expression',Number(target.value));break;
    case 'leftHand':applyPrefs('leftHand',(target as HTMLInputElement).checked);break;
    case 'interact':applyPrefs('interact',target.value);break;
    case 'jump':applyPrefs('jump',target.value);break;
  }
});
el('overlay').addEventListener('click',event=>{if(event.target===el('overlay')&&panel!=='replay-result')closePanel();});
el('overlay').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const elements=[...el('panel').querySelectorAll<HTMLElement>('button:not([disabled]):not([hidden]),input:not([hidden]),select,summary')];
  if(event.shiftKey&&document.activeElement===elements[0]){event.preventDefault();elements.at(-1)?.focus();}
  else if(!event.shiftKey&&document.activeElement===elements.at(-1)){event.preventDefault();elements[0]?.focus();}
});
function frame(now:number){
  requestAnimationFrame(frame);
  if(document.hidden){lastTime=now;renderClock.reset();return;}
  const dt=Math.min(.25,(now-(lastTime||now-16.6))/1000);
  lastTime=now;
  if(!ready)return;
  const playing=!title&&!panel&&!photo;
  if(!playing||film())pendingJump=false;
  if(!title&&(playing||multiplayer)){
    const current:Drive=playing&&!film()?input.read():neutral;
    pendingJump ||= current.jump;
    if(multiplayer){
      netBudget+=dt;
      if(netBudget>.045||current.jump){room?.send('input',current);netBudget=0;}
    }
    frameBudget=Math.min(.23,frameBudget+dt);
    while(frameBudget>=fixedStep){
      if(replay&&playing&&!film())replay.elapsed+=fixedStep;
      if(!multiplayer||room){
        const wasGrounded=player.grounded;
        const jumped=current.jump||pendingJump;
        pendingJump=false;
        const result=physics.move(player,cooperativeDrive(progress,player,[player,...others.values()],{...current,jump:jumped}),progress,[player,...others.values()]);
        if(jumped&&wasGrounded&&!player.grounded) cue('jump');
        if(result&&!multiplayer)notify(result);
        if(!multiplayer){
          const completed=tickRace(progress,player,fixedStep);
          if(completed){notify(completed);if(!player.race)void persist();}
          if(locationChapter(progress)===18&&tickFootball(progress,[player],fixedStep))void persist();
          worldTime+=fixedStep;
        }
        physics.step();
      }
      frameBudget-=fixedStep;
    }
  }
  const draw=renderClock.take(now,prefs.fps);
  if(draw===null)return;
  if(!title) hud();
  if(panel==='settings') text('fps-current',renderClock.actual?renderClock.actual+' FPS':'—');
  {
    const region=title?'workshop':chapters[locationChapter(progress)].region;
    const camera=view.camera.position;
    const direction=view.camera.getWorldDirection(view.audioForward);
    audioFrame(draw,player,region,!!film(),title||!!panel||film()?.pausedAt!==undefined,others.values(),
      [camera.x,camera.y,camera.z],[direction.x,direction.y,direction.z],region==='garden'&&climate(locationChapter(progress),worldTime,region).weather==='rain');
  }
  view.render(draw,title?now/1000:worldTime+(multiplayer?Math.min(.11,Math.max(0,now-networkFrameAt)/1000):0),progress,player,others,input.radius,input.rotation,input.pitch,title,prefs.fps,trackedStation,prefs.reducedMotion);
}
async function boot(){
  document.body.classList.toggle('left-hand',prefs.leftHand);
  refreshLanguage();
  document.body.classList.toggle('large-subtitles',prefs.largeText);
  window.LittleUnitsNearby?.frameRate(prefs.fps);
  try {
    const results=await Promise.allSettled([loadRobot(),initPhysics(),Promise.all(soloSlots.map(async id=>[id,await readSave(id)] as const))]);
    if(results[0].status==='rejected')throw results[0].reason;
    if(results[1].status==='rejected')throw results[1].reason;
    if(results[2].status==='fulfilled'){
      for(const [id,value] of results[2].value)if(value)saves.set(id,value);
      save=saves.get(slot)??null;
    }
    else {saveReadable=false;saveStatus='Local storage is unavailable.';}
    physics=new Physics();
    view=new View(el<HTMLCanvasElement>('world'),prefs.quality);
    ready=true;
    button('play').disabled=false;
    button('continue').disabled=!save;
    if(saveStatus) text('boot',saveStatus);else hide('boot',true);
    requestAnimationFrame(frame);
    const invited=new URLSearchParams(location.search).get('room');
    if(!android&&invited&&/^[A-Za-z0-9_-]{1,24}$/.test(invited)){
      openPanel('multiplayer');
      const code=el<HTMLInputElement>('room-code');code.value=invited;
    }
  } catch(error) {
    text('boot','Could not start the game. '+(error instanceof Error?error.message:'Reload to retry.'));
    console.error(error);
  }
}
void boot();
if(!android&&import.meta.env.PROD&&'serviceWorker' in navigator) window.addEventListener('load',()=>{void navigator.serviceWorker.register('/sw.js').catch(console.warn);});
