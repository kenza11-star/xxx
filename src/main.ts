import { prepareWorkshop } from './workshop-art.js';
declare const __GAME_RELEASE__: {version:string;revision:string};
import { factoryPaint, preset, readPaint, studioMarkup } from './studio.js';
import type { Paint } from './studio.js';
import { callsign } from '../shared/appearance.js';
import { layoutFor } from './interface.js';
import { icon, mountIcons } from './icons.js';
import { CraftUi, itemImage } from './craft-ui.js';
import { itemNames, quantity } from '../shared/crafting.js';
import type { Item } from '../shared/crafting.js';
import { copyWorld, importWorld, makeWorld, worldName } from './worlds.js';
import type { World } from './worlds.js';
import { difficulties, freeField, modes } from '../shared/world-mode.js';
import type { Difficulty, WorldMode } from '../shared/world-mode.js';
import { drawSurvey, filters, reveal } from './survey.js';
import type { Filter } from './survey.js';
import { installGameUi, picker, slider, toggle } from './game-ui.js';
import { activeScene, canWaystations, conversation, filmLines, guardian, guardianGoals, isStory, outcomes, sceneElapsed, storyMissions, storyStart, trust } from '../shared/story.js';
import { climate, isV3, missionDetails, rideObjectives } from '../shared/expansion.js';
import { atBench, constructionChapter, modules, nearbyStorage, onGrid, pieceId, recipes, resources, tickFootball } from '../shared/workshop.js';
import type { Gear, Module } from '../shared/workshop.js';
import { vehicles } from '../shared/vehicles.js';
import { NearbyRoom } from './nearby-room.js';
import { translator, translateTree, missionNotes } from './language.js';

import { FrameClock } from './frame-rate.js';
import './style.css';

installGameUi();
mountIcons(document);
import type { Room } from 'colyseus.js';
import { allStations, campaignChapters, challengeKinds, chapters, colors, emotes, expressions, finales, raceRoute, regions, stationsFor, v2Notes } from '../shared/campaign.js';
import type { Station } from '../shared/campaign.js';
import { act, atCheckpoint, batteryCapacity, cooperativeDrive, liveStations, goal, loadProgress, locationChapter, nearby, neutral, newExpedition, newPlayer, newProgress, restartStory, stationPosition, travelChapters, tickRace } from '../shared/rules.js';
import type { Action, Drive, Player, Progress } from '../shared/rules.js';
import { checkpointPlayer, fixedStep, initPhysics, Physics } from '../shared/physics.js';
import { loadRobot } from './robot.js';
import { View } from './view.js';
import { Input } from './input.js';
import { deleteWorld, prefsRead, readSave, readWorlds, soloSlots, writeSave, writeWorld } from './storage.js';
import type { NearbySaveSlot, Prefs, SoloSlot } from './storage.js';
import { audioFrame, audioOn, audioVolume, cue } from './audio.js';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const button=(id:string)=>el<HTMLButtonElement>(id);
const hide=(id:string,hidden:boolean)=>{el(id).hidden=hidden;};
const text=(id:string,value:string)=>{const element=el(id);value=tr(value);if(element.textContent!==value) element.textContent=value;};
const safe=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]!);
const prefs=prefsRead();
let appliedPaint=readPaint({...prefs});
try{const raw=localStorage.getItem('lu:chassis');if(raw)appliedPaint=readPaint(JSON.parse(raw));}catch{ /* Start with the previous display settings. */ }
let studioPaint:Paint={...appliedPaint};
let studioTab='shell';
const tr=(value:string)=>translator(value,prefs.language);
const android=import.meta.env.MODE==='android';
const remoteDefault=(import.meta.env.VITE_MULTIPLAYER_URL as string|undefined) ||
  (android?'':import.meta.env.DEV?location.protocol+'//'+location.hostname+':2567':location.origin);
const verbs:Record<Station['verb'],string>={talk:'Talk',use:'Use',magnet:'Magnet',pulse:'Pulse',plate:'Close circuit',collect:'Recover',choose:'Choose',race:'Start race',build:'Fabricate',vehicle:'Drive',repair:'Repair',climb:'Climb',rest:'Rest',push:'Push',carry:'Pick up',deliver:'Insert battery'};
const keyLabel:Record<string,string>={KeyE:'E',KeyF:'F',Enter:'Enter',Space:'Space',KeyQ:'Q',KeyX:'X'};
const panelTitles:Record<string,string>={
  worlds:'Worlds', 'world-new':'Create world', 'world-rename':'Rename world', 'world-delete':'Delete world',
  lobby:'Room lobby', craft:'Crafting', credits:'Little Units', pause:'Paused',settings:'Settings',multiplayer:'Multiplayer',map:'World map',
  journal:'Journal',inventory:'Inventory',customize:'Customize',emotes:'Signals',
  workshop:'Workshop',garage:'Vehicle garage',help:'Controls',choice:'The network',ending:'Homecoming',overwrite:'New expedition', story:'Chapters and saves', dialogue:'Dialogue', gallery:'Archive and achievements', 'replay-result':'Chapter complete',
};
let view:View,physics:Physics;
let ready=false;
let title=true;
let panel='';
let beforePanel:HTMLElement|null=null;
let slot:SoloSlot='solo';
const saves=new Map<SoloSlot,Progress>();
let save:Progress|null=null;
const worlds=new Map<string,World>();
let activeWorld:World|undefined;
let selectedWorld='';
let worldSeconds=0;
let worldAutosave=0;
let lastWorld='';
let worldBusy=false;
let worldNotice='';
const draft={mode:'story' as WorldMode,difficulty:'standard' as Difficulty,inventory:'standard',region:0,name:''};
let survey=new Map<number,Set<number>>();
const waypoints=new Map<number,readonly [number,number]>();
let mapFilter:Filter='all';
let mapLevel:'all'|'ground'|'upper'='all';
const mapCamera={x:0,z:0,zoom:1};
let mapAnimation=0;
let mapDrag:{id:number;x:number;y:number;changed:boolean}|undefined;
let mapClock=0;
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
let settingsTab='graphics';
let buildKind:Module='charger',buildTurn=0,buildSlot='0,0';
let photo=false;
let workshopMessage='';
const craft=new CraftUi();
let equipped=0;
let lastHotbar='';
let trackedStation='';
let coopMessage='';
let latency:number|undefined;
let pingNext=0,pingSent=0,pingSerial=0;
let roomDifficulty:Difficulty='standard';
let roomMission='story',roomDistrict=0;
let playerName=callsign(localStorage.getItem('lu:player-name'));
let lobbySignature='';
let canConfigureRoom=false;
let nearbyMode:'wifi'|'bluetooth'|'online'='wifi';
let devices:{address:string;name:string}[]=[];
const localMultiplayer=android&&typeof window.LittleUnitsNearby==='object';
const bluetooth=localMultiplayer&&window.LittleUnitsNearby?.bluetoothSupported?.()===true;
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
  if(code==='KeyI')openPanel('inventory');
  if(code==='KeyK')openPanel('craft');
  if(/^Digit[1-9]$/.test(code)){equipped=Number(code.slice(5))-1;useEquipment();}
  if(code==='KeyF'&&prefs.interact!=='KeyF')useEquipment();
  if(code==='KeyR') openPanel('emotes');
  if(code==='KeyC') input.orient();
});

function refreshLanguage(){
  document.documentElement.lang=prefs.language;
  text('release-id','V'+__GAME_RELEASE__.version+' · '+__GAME_RELEASE__.revision.slice(0,7));
  translateTree(el('title'),tr);
  translateTree(el('loading-screen'),tr);
  translateTree(el('world'),tr,true);
  translateTree(el('hud'),tr,true);
  translateTree(el('photo-bar'),tr);
  translateTree(el('cinematic'),tr);
  document.body.classList.toggle('reduce-motion',prefs.reducedMotion);
  if(!title){hud();const region=regions[chapters[locationChapter(progress)].region];text('region-name',region.name);text('region-sub',region.subtitle);}
}
function notify(value:string) {
  if(!value) return;
  if(panel==='workshop'||panel==='garage'||panel==='customize'||panel==='craft')workshopMessage=value;
  if(panel==='customize'&&el('studio-status'))text('studio-status',value);
  if((panel==='workshop'||panel==='garage'||panel==='craft')&&el('workshop-status'))text('workshop-status',value);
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
  text('chapter',freeField(progress.field)?tr(progress.field!.mode):tr('CHAPTER')+' '+String(route.indexOf(progress.chapter)+1).padStart(2,'0')+' / '+String(route.length).padStart(2,'0'));
  text('mission-title',freeField(progress.field)?regions[chapters[locationChapter(progress)].region].name:chapter.title);
  const scene=film();
  const chapterId=locationChapter(progress);
  const machine=guardian(chapterId,worldTime,progress.activated.includes(guardianGoals[chapterId]));
  const objective=freeField(progress.field)?'Explore districts and track destinations from the world map.':progress.ending?'Expedition complete. Revisit districts from the world map.':chapter.hints[progress.step];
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
  hide('prompt',!prefs.tutorials||!verb||Boolean(panel)||!!scene);
  text('action-key',keyLabel[prefs.interact]);
  text('action-label',verb);
  text('action-name',kick?'Football':circuit?'Circuit Trial':release?'Reserve power cell':location?.label??(player.ride?vehicles[player.ride.kind].name:'RC Cart'));
  text('mission-step',freeField(progress.field)||progress.ending?'':(progress.step+1)+'/'+chapter.steps.length);
  document.body.classList.toggle('driving',player.vehicle);
  button('touch-jump').setAttribute('aria-label',tr(player.ride?.kind==='drone'||player.ride?.kind==='aircraft'?'Climb':player.vehicle?'Brake':'Jump'));
  setActionIcon('touch-jump',player.vehicle&&player.ride?.kind!=='drone'&&player.ride?.kind!=='aircraft'?'brake':'jump');
  button('touch-sprint').setAttribute('aria-label',tr(player.vehicle?'Boost':'Sprint'));
  setActionIcon('touch-action',player.vehicle&&!location?'door':location?.verb==='pulse'?'pulse':location?.verb==='magnet'?'magnet':'hand');
  button('touch-action').disabled=!verb;
  renderHotbar();
  hide('squad',!multiplayer);
  if(multiplayer) text('squad',room?(room instanceof NearbyRoom?'':tr('CODE')+' '+roomCode+' · ')+(1+[...others.values()].filter(p=>p.online).length)+'/4'+(latency===undefined?'':' · '+latency+' ms'):'RECONNECTING…');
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
  const snapshot=loadProgress(progress),target=slot,world=activeWorld;
  try {
    if(world){
      world.progress=snapshot;world.played=Date.now();world.seconds+=Math.floor(worldSeconds);worldSeconds%=1;
      world.survey=Object.fromEntries([...survey].map(([id,cells])=>[id,[...cells]]));
      await writeWorld(world);
      if(manual)notify('Checkpoint saved on this device.');
      return;
    }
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
  if(key==='reducedMotion')document.body.classList.toggle('reduce-motion',prefs.reducedMotion);
  try { localStorage.setItem('lu:prefs',JSON.stringify(prefs)); }
  catch { /* Keep settings for the current tab when persistent storage is unavailable. */ }
  document.body.classList.toggle('left-hand',prefs.leftHand);
  if(['quality','resolution','texture','antialias','shadows','reflections','vegetation','particles','post'].includes(key))view?.configure(prefs);
  applyControlStyle();
  if(key==='volume'||key==='music'||key==='effects'||key==='ambience')audioVolume(prefs.volume,prefs.music,prefs.effects,prefs.ambience);
  document.body.classList.toggle('large-subtitles',prefs.largeText);
  if(key==='color'||key==='expression'){
    setPlayerPaint();appearance();
  }
}
function applyControlStyle(){
  const root=document.body.style;
  root.setProperty('--stick-size',String(prefs.stickSize));
  root.setProperty('--action-size',String(prefs.actionSize));
  root.setProperty('--stick-lift',Math.round(prefs.stickLift*100)+'px');
  root.setProperty('--action-lift',Math.round(prefs.actionLift*100)+'px');
  root.setProperty('--controls-inset',Math.round(prefs.controlsInset*100)+'px');
  document.body.classList.toggle('jump-left',prefs.jumpLeft);
  root.setProperty('--control-opacity',String(prefs.controlOpacity));
}
function start(expedition:Progress,world?:World) {
  audioOn(prefs.volume,prefs.music,prefs.effects,prefs.ambience);
  wasFilm=false;
  activeWorld=world;worldSeconds=0;worldAutosave=0;waypoints.clear();
  survey=new Map(Object.entries(world?.survey??{}).map(([key,cells])=>[Number(key),new Set(cells)]));
  if(world){
    lastWorld=world.id;
    try{localStorage.setItem('lu:last-world',lastWorld);}catch{ /* Keep the world open in this session. */ }
    button('continue').disabled=false;
  }
  if(!multiplayer) {
    progress=loadProgress(expedition);
    physics.remove(player);
    player=checkpointPlayer(progress);
    setPlayerPaint();
    physics.setChapter(locationChapter(progress));
    worldTime=physics.time=0;
    physics.reconcile(player);
  }
  frameBudget=0;pendingJump=false;
  title=false;
  hide('title',true);hide('hud',false);document.body.classList.add('in-game');
  input.clear();input.orient();closePanel();hud();announceRegion();
  if(world){
    void persist();
    view.thumbnail(thumbnail=>{
      if(activeWorld===world&&world.thumbnail!==thumbnail){world.thumbnail=thumbnail;void persist();}
    });
  }
}
function toTitle(){
  if(photo)photoMode(false);
  if(!multiplayer&&!title) void persist();
  activeWorld=undefined;
  lastHotbar='';
  const previous=room;
  room=null;multiplayer=false;roomCode='';others.clear();awaitedFrame=false;
  rejoinGeneration++;
  if(previous) {
    sessionStorage.removeItem('lu:rejoin');
    void previous.leave();
  }
  replay=null;wasFilm=false;hide('cinematic',true);document.body.classList.remove('in-cinematic');
  title=true;closePanel();hide('hud',true);hide('title',false);document.body.classList.remove('in-game');
  button('continue').disabled=!save&&!worlds.has(lastWorld);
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
  if(panel==='workshop'||panel==='garage'||panel==='craft')renderPanel();
  hud();
}
function finishReplay(){
  if(!replay)return;
  const {chapter,elapsed}=replay;
  const time=Math.max(.01,Math.round(elapsed*100)/100);
  const world=activeWorld;
  const source=world?.progress??save;
  if(source?.story&&time<(source.story.best?.[chapter]??Infinity)){
    (source.story.best??={})[chapter]=time;
    void (world?writeWorld(world):writeSave(source,slot)).catch(()=>notify('Could not save the replay time.'));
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
  if(prefs.haptics)navigator.vibrate?.(12);
  if(site.id==='builders-work'||site.id==='sky-workbench'||site.id==='story-workbench'||site.id.startsWith('base-')&&site.verb==='use')openPanel('workshop');
}

const values=(labels:readonly string[])=>labels.map((label,i)=>[i,label] as const);
const prefPicker=(label:string,key:keyof Prefs,options:readonly (readonly [string|number,string])[])=>picker(label,key,options,String(prefs[key]),'data-pref="'+key+'"');
const hotbar=['Magnet','Pulse','Energy cell','Repair module','Field kit','Crafting','Inventory','World map','Signals'];
const symbols=['magnet','pulse','battery','repair','kit','grid','bag','map','signal'];
function setActionIcon(id:string,symbol:string){
  const control=el(id);
  if(control.dataset.iconName!==symbol){control.dataset.iconName=symbol;control.innerHTML=icon(symbol);}
}
function renderHotbar(){
  const stock=progress.workshop;
  const cell=stock?quantity(stock,'e'):0,repair=stock?quantity(stock,'r'):0;
  const key=[equipped,cell,repair,prefs.language].join('/');
  if(key===lastHotbar)return;
  lastHotbar=key;
  el('hotbar').innerHTML=hotbar.map((name,index)=>'<button data-hotbar="'+index+'" aria-label="'+safe(tr('Select')+' '+tr(name))+'" aria-pressed="'+(index===equipped)+'"><span aria-hidden="true">'+icon(symbols[index])+'</span><small>'+(index===2?cell:index===3?repair:index+1)+'</small></button>').join('');
  const action=button('touch-equipment');action.setAttribute('aria-label',tr('Use equipped item')+' · '+tr(hotbar[equipped]));setActionIcon('touch-equipment',symbols[equipped]);
}
function useEquipment(){
  if(title||panel||!!film()||photo)return;
  if(equipped===0||equipped===1){
    const verb=equipped===0?'magnet':'pulse';
    const site=nearby(progress,player,worldTime,[player,...others.values()],verb);
    if(site)perform({kind:verb,id:site.id});
    else notify(verb==='magnet'?'Move close to a magnetic object.':'Move close to a circuit.');
  }else if(equipped===2||equipped===3)perform({kind:'use-item',id:equipped===2?'e':'r'});
  else if(equipped===4)perform({kind:'kit',id:''});
  else openPanel(['craft','inventory','map','emotes'][equipped-5]);
  if(prefs.haptics)navigator.vibrate?.(12);
}
function drawMap(mini=false){
  const current=locationChapter(progress), route=travelChapters(progress.chapter);
  const selected=displayedRegions[mapRegion]===chapters[current].region?current:route[mapRegion];
  const chapter=mini?current:selected;
  return drawSurvey({chapter,progress,players:[player,...others.values()],time:worldTime,cells:survey.get(chapter)??new Set(),
    filter:mini?'all':mapFilter,level:mini?'all':mapLevel,tracking:trackedStation,waypoint:waypoints.get(chapter),names:tr});
}
const mapView=()=>{
  const span=40/mapCamera.zoom;
  return [mapCamera.x-span/2,mapCamera.z-span*.4,span,span*.8];
};
function redrawMap(){
  const svg=document.getElementById('survey-plan');
  if(!svg)return;
  svg.innerHTML=drawMap();
  if(!mapAnimation)svg.setAttribute('viewBox',mapView().join(' '));
}
function mapMarkup(){
  const region=regions[displayedRegions[mapRegion]],current=locationChapter(progress);
  const same=chapters[current].region===displayedRegions[mapRegion];
  const unlocked=progress.ending||freeField(progress.field);
  const revealed=survey.get(same?current:travelChapters(progress.chapter)[mapRegion])?.size??0;
  const stations=same?liveStations(progress,worldTime).filter(site=>!site.secret&&['race','repair','vehicle','rest'].includes(site.verb)):[];
  return '<section class="atlas"><nav class="atlas-regions">'+displayedRegions.map((id,i)=>'<button data-map="'+i+'" style="--district:url('+districtPreview(id)+')" aria-pressed="'+(i===mapRegion)+'"><span>'+safe(regions[id].name.replace('The ',''))+'</span></button>').join('')+'</nav>'+
    '<div class="map-wrap"><svg id="survey-plan" role="img" aria-label="'+safe(region.name)+' floor plan" viewBox="-20 -16 40 32">'+drawMap()+'</svg>'+
    '<div class="map-tools"><button data-map-scale="in" aria-label="Zoom in">+</button><button data-map-scale="out" aria-label="Zoom out">−</button><button data-map-scale="reset">Reset</button></div></div>'+
    '<aside class="atlas-legend"><h3>'+safe(tr(region.name))+'</h3><div class="screen-tabs">'+filters.map(filter=>'<button data-map-filter="'+filter+'" aria-pressed="'+(filter===mapFilter)+'">'+safe(tr(filter))+'</button>').join('')+'</div>'+
    '<div class="screen-tabs">'+([['all','All levels'],['ground','Ground level'],['upper','Upper level']] as const).map(([level,label])=>'<button data-map-level="'+level+'" aria-pressed="'+(mapLevel===level)+'">'+safe(tr(label))+'</button>').join('')+'</div>'+
    '<p>'+safe(tr(revealed?'Tap the map to set a waypoint. Drag to pan.':'Unsurveyed district. Markers appear as you explore.'))+'</p>'+
    '<div class="panel-row"><button data-action="clear-waypoint">Clear waypoint</button><button data-track="">Track objective</button>'+
    (unlocked&&!same?'<button data-action="travel">Travel to '+safe(region.name.replace(/^The /,''))+'</button>':'')+'</div>'+
    (stations.length?'<div class="map-links">'+stations.map(site=>'<button data-track="'+site.id+'">'+safe(tr(site.label))+'</button>').join('')+'</div>':'')+'</aside></section>';

}
function surveyFrame(dt:number){
  mapClock+=dt;if(mapClock<.2)return;mapClock=0;
  const chapter=locationChapter(progress);
  let cells=survey.get(chapter);
  if(!cells){cells=new Set();survey.set(chapter,cells);}
  for(const actor of [player,...others.values()])if(actor.online)reveal(cells,actor.x,actor.z);
  if(panel==='map')redrawMap();
  hide('minimap',!prefs.minimap||photo||!!film());
  if(prefs.minimap){
    const mini=el('mini-plan');
    mini.setAttribute('viewBox',[player.x-6,player.z-6,12,12].join(' '));
    mini.style.transform=prefs.rotateMap?'rotate('+(-input.rotation)+'rad)':'';
    mini.innerHTML=drawMap(true);
  }
}
const districtPreview=(region:string)=>'/assets/districts/'+region+'.webp';
function worldCard(world:World){
  const hours=Math.floor(world.seconds/3600),minutes=Math.floor(world.seconds/60)%60;
  const labels=world.progress.field;
  const region=chapters[locationChapter(world.progress)].region,sector=regions[region].name;
  const visited=new Set(Object.keys(world.survey??{}).map(key=>chapters[Number(key)]?.region).filter(Boolean)).size;
  const last=world.played?new Intl.DateTimeFormat(prefs.language,{dateStyle:'medium'}).format(world.played):tr('Unplayed');
  const finished=world.progress.story?.completed.length??0;
  return '<article class="world-feature"><figure><img alt="" src="'+safe(world.thumbnail||districtPreview(region))+'"><figcaption>'+safe(tr(sector))+'</figcaption></figure>'+
    '<div class="world-meta"><h3>'+safe(world.name)+'</h3><div class="world-tags"><span>'+safe(tr(labels?.mode??'story'))+'</span><span>'+safe(tr(labels?.difficulty??'standard'))+'</span><span>'+safe(tr('Solo save'))+'</span></div>'+
    '<progress max="10" value="'+finished+'" aria-label="'+safe(tr('Chapters complete'))+'"></progress><small>'+finished+' / 10 '+safe(tr('chapters complete'))+' · '+visited+' '+safe(tr('districts visited'))+'</small>'+
    '<dl><div><dt>Playtime</dt><dd>'+hours+' h '+minutes+' min</dd></div><div><dt>Last played</dt><dd>'+last+'</dd></div></dl>'+
    '<div class="world-actions">'+[['open','Open'],['rename','Rename'],['duplicate','Duplicate'],['export','Export'],['delete','Delete']].map(([action,label])=>
      '<button '+(action==='open'?'class="primary" ':'')+'data-world-action="'+action+'" data-world-id="'+world.id+'">'+label+'</button>').join('')+'</div></div></article>';
}
function renderPanel(){
  drawPanel();
  translateTree(el('panel-content'),tr);
  mountIcons(el('panel-content'));
}
function drawPanel(){
  const content=el('panel-content');
  el('close').setAttribute('aria-label',tr('Close'));
  hide('close',panel==='replay-result');
  const heading=panelTitles[panel];
  text('panel-title',panel==='ending'&&progress.ending?endingInfo().title:heading);
  const makeButton=(name:string,actName:string,primary=false)=>'<button '+(primary?'class="primary" ':'')+'data-action="'+actName+'">'+name+'</button>';
  const nav=(name:string,id:string)=>'<button data-panel="'+id+'">'+name+'</button>';
  if(panel==='worlds'){
    content.innerHTML='<div class="world-toolbar">'+nav('Create world','world-new')+makeButton('Import world','world-import-file')+
      nav('Chapters and saves','story')+'<input type="file" id="world-import" accept=".json,application/json" hidden></div>'+
      '<p class="form-status" role="status">'+safe(tr(worldNotice))+'</p>'+
      ([...worlds.values()].sort((a,b)=>(b.played||b.created)-(a.played||a.created)).map(worldCard).join('')||
      '<div class="world-empty" style="--district:url(/assets/districts/workshop.webp)"><div><h3>Your worlds</h3><p>Create a world to keep its own progress. Earlier saves are available in Chapters and saves.</p></div></div>');
    return;
  }
  if(panel==='world-new'){
    const modeNames:Record<WorldMode,string>={story:'Play the ten-chapter campaign.',sandbox:'Build and explore with district travel available.',creative:'Build and craft without spending materials.',exploration:'Explore with a survey scanner from the start.'};
    const difficultyNotes:Record<Difficulty,string>={relaxed:'Lighter battery drain in hazards.',standard:'Standard battery drain in hazards.',hard:'Hazards drain your battery faster.'};
    const region=displayedRegions[draft.mode==='story'?0:draft.region];
    content.innerHTML='<div class="world-builder"><figure><img src="'+districtPreview(region)+'" alt=""><figcaption>'+safe(tr(regions[region].name))+'</figcaption></figure>'+
      '<div class="builder-controls"><label>World name <input id="world-name" type="text" maxlength="48" value="'+safe(draft.name)+'" autocomplete="off"></label>'+
      '<fieldset><legend>Mode</legend><div class="mode-options">'+modes.map(mode=>'<button data-world-mode="'+mode+'" aria-pressed="'+(draft.mode===mode)+'"><strong>'+safe(tr(mode))+'</strong><small>'+safe(tr(modeNames[mode]))+'</small></button>').join('')+'</div></fieldset>'+
      '<section class="builder-options">'+picker('Difficulty','world-difficulty',difficulties.map(level=>[level,level]),draft.difficulty)+
      (draft.mode==='story'?'':picker('Starting district','world-region',displayedRegions.map((id,index)=>[index,regions[id].name]),draft.region))+
      picker('Starting inventory','world-inventory',[['standard','Standard kit'],['supplies','Extra materials']],draft.inventory)+'</section>'+
      '<p>'+safe(tr(difficultyNotes[draft.difficulty]))+'</p><div class="panel-row">'+makeButton('Create and play','world-create',true)+nav('Back to worlds','worlds')+'</div>'+
      '<p class="form-status" role="status">'+safe(tr(worldNotice))+'</p></div></div>';
    return;
  }
  if(panel==='world-rename'||panel==='world-delete'){
    const world=worlds.get(selectedWorld);
    if(!world){content.innerHTML=nav('Back to worlds','worlds');return;}
    content.innerHTML=(panel==='world-delete'?'<p>Delete <strong>'+safe(world.name)+'</strong> and its local checkpoint?</p>':'<label>World name<input id="world-name" maxlength="48" value="'+safe(world.name)+'"></label>')+
      '<div class="panel-row">'+makeButton(panel==='world-delete'?'Delete world':'Save name',panel==='world-delete'?'world-delete-confirm':'world-rename-confirm',true)+nav('Cancel','worlds')+'</div>'+
      '<p role="status">'+safe(tr(worldNotice))+'</p>';
    return;
  }
  if(panel==='lobby'){
    const team=[player,...others.values()];
    content.innerHTML='<section class="lobby-stage"><div class="connection-strip"><strong>'+safe(roomCode)+'</strong><span class="form-status">'+(latency===undefined?tr('Measuring connection…'):latency+' ms')+'</span></div>'+
      '<div class="lobby-space" aria-hidden="true"></div><ol class="squad-roster">'+Array.from({length:4},(_,i)=>{
        const unit=team[i];
        return '<li data-live="'+Boolean(unit?.online)+'"><div><strong>'+safe(unit?.name||(i===0?tr('Your unit'):unit?tr('Squad unit')+' '+(i+1):tr('Empty slot')))+'</strong><small>'+safe(tr(!unit?'Available':!unit.online?'Reconnecting':unit.ready?'Ready':'Not ready'))+'</small></div></li>';
      }).join('')+'</ol><div class="lobby-dock"><div class="panel-row">'+
      (roomCode==='Bluetooth'?'':makeButton('Copy room code','copy'))+(room instanceof NearbyRoom?'':makeButton('Copy invitation','invite'))+'<span>'+safe(tr(chapters[locationChapter(progress)].title))+'</span></div>'+
      makeButton(player.ready?'Set not ready':'Set ready','ready',true)+'</div>'+
      (canConfigureRoom?'<details class="lobby-host" '+(content.querySelector('.lobby-host[open]')?'open':'')+'><summary>Host settings</summary><div class="panel-row"><span>'+safe(tr('Difficulty'))+' · '+safe(tr(progress.field?.difficulty??'standard'))+'</span>'+
      (progress.workshop?'<button data-v3="access" data-id="'+(progress.workshop.access==='team'?'host':'team')+'">'+safe(tr(progress.workshop.access==='team'?'Team can spend':'Host can spend'))+'</button>':'')+'</div></details>':'')+
      '<p class="form-status" id="pause-status" role="status"></p></section>';
    return;
  }
  if(panel==='multiplayer'){
    const profile='<label>Player name<input id="player-name" maxlength="20" autocomplete="off" value="'+safe(playerName)+'"></label>';
    const options='<div class="settings-grid">'+picker('Room difficulty','room-difficulty',difficulties.map(level=>[level,level]),roomDifficulty)+
      picker('Expedition','room-mission',[['story','Awakening'],['mechanical','Mechanical Rush'],['free','Free exploration']],roomMission)+
      '<div id="room-district-field"'+(roomMission==='free'?'':' hidden')+'>'+picker('Starting district','room-district',displayedRegions.map((id,index)=>[index,regions[id].name]),roomDistrict)+'</div></div>';
    const tabs='<div class="network-tabs network-tabs-v2">'+(['wifi','bluetooth','online'] as const).filter(link=>link!=='bluetooth'||bluetooth).map(link=>
      '<button data-link="'+link+'" aria-pressed="'+(nearbyMode===link)+'">'+({wifi:'Wi-Fi / hotspot',bluetooth:'Bluetooth',online:'Online'})[link]+'</button>').join('')+'</div>';
    if(localMultiplayer&&nearbyMode!=='online'){
      content.innerHTML=tabs+profile+options+
        (nearbyMode==='wifi'
          ?'<p>Connect both phones to the same Wi-Fi or hotspot. The host shares its room code from Pause.</p>'
          :'<p>Pair the phones in Android Bluetooth settings before joining. The host creates the room first.</p>')+
        '<button class="primary" data-action="nearby-host">Host nearby game</button>'+
        (nearbyMode==='wifi'
          ?'<form id="nearby-join" class="panel-row"><label class="grow">Room code<input id="nearby-code" placeholder="192.168.1.4:42000/123456" spellcheck="false" required></label><button>Join room</button></form>'
          :'<button data-action="nearby-scan">List paired phones</button>'+
            picker('Paired phone','nearby-device',devices.map(d=>[d.address,d.name]),devices[0]?.address??'')+
            '<button data-action="nearby-join"'+(devices.length?'':' disabled')+'>Join room</button>')+
        '<p class="form-status" id="connection-status" role="status"></p>';
      el('nearby-join')?.addEventListener('submit',event=>{event.preventDefault();void connectNearby(false);});
      text('connection-status',coopMessage);
      return;
    }
    content.innerHTML='<div class="lobby-setup"><figure><p>Start an expedition for up to four units, or enter a room code from a friend.</p></figure><section class="connection-form"></section></div>';
    content.querySelector('.connection-form')!.append(el<HTMLTemplateElement>('multiplayer-template').content.cloneNode(true));
    el('join-form').insertAdjacentHTML('beforebegin',profile+options);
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
    content.innerHTML='<p>'+safe(tr(chapters[replay.chapter].title))+'</p><strong class="result-time">'+replay.elapsed.toFixed(2)+' s</strong>'+makeButton('Main menu','title',true);
    return;
  }
  if(panel==='dialogue'&&dialogueSite){
    const chat=conversation(dialogueSite.id);
    if(!chat){content.textContent='';return;}
    const unavailable=!multiplayer&&dialogueSite.id==='story-end'&&!canWaystations(progress.story!,progress.collected);
    content.innerHTML='<div class="eyebrow">'+safe(chat.speaker)+'</div><p class="dialogue-copy">'+safe(tr(chat.line))+'</p><div class="dialogue-options">'+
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
    content.innerHTML='<div class="pause-primary">'+makeButton('Resume','close',true)+'</div><p>'+ (multiplayer?'Room '+safe(roomCode)+' · The expedition keeps running.':'Your solo expedition is paused.')+'</p><div class="pause-checkpoint">'+
      (multiplayer?(roomCode==='Bluetooth'?'':makeButton('Copy room code','copy')+(room instanceof NearbyRoom?'':makeButton('Copy invitation','invite'))):(replay?'<span>Chapter replay</span>':makeButton('Save checkpoint','save')+makeButton('Load checkpoint','reload')))+
      '</div><div class="pause-actions">'+nav('Settings','settings')+nav('Customize','customize') +nav('Journal','journal')+(multiplayer?nav('Room lobby','lobby'):'')+nav('Chapters','story')+nav('Controls','help')+(progress.workshop?nav('Workshop','workshop')+nav('Vehicle garage','garage'):'')+makeButton('Photo mode','photo')+makeButton('Main menu','title')+
      '</div><p class="form-status" id="pause-status" role="status"></p>';
    return;
  }
  if(panel==='craft'){
    const storage=nearbyStorage(progress,player,locationChapter(progress));
    content.innerHTML=progress.workshop?craft.render(progress.workshop,atBench(progress,player,locationChapter(progress)),progress.chapter,workshopMessage,progress.field?.mode==='creative',tr,storage?pieceId(storage):''):'<p>This legacy checkpoint uses the original workshop recipes.</p>';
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
    const list=progress.chapter>=20||progress.field?nav('Open crafting grid','craft'):Object.entries(recipes).map(([key,recipe])=>'<div class="workshop-row"><div><strong>'+safe(tr(recipe.name))+'</strong><small>'+safe(tr(recipe.detail))+'</small></div>'+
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
        '<div class="settings-grid">'+picker('Module','base-kind',Object.entries(modules).map(([key,value])=>[key,value.name]),buildKind)+
        picker('Rotation','base-turn',[0,1,2,3].map(turn=>[turn,turn*90+'°']),buildTurn)+'</div>'+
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
    const tabs=[['graphics','Graphics'],['controls','Controls'],['audio','Audio'],['gameplay','Gameplay'],['online','Multiplayer']];
    const switchFor=(key:'jumpLeft'|'antialias'|'shadows'|'reflections'|'vegetation'|'particles'|'post'|'haptics'|'minimap'|'rotateMap'|'tutorials'|'leftHand'|'subtitles'|'largeText'|'reducedMotion',name:string)=>toggle(name,key,prefs[key]);
    const rangeFor=(label:string,key:'sensitivity'|'volume'|'music'|'effects'|'ambience'|'resolution'|'deadzone'|'stickSize'|'actionSize'|'controlOpacity'|'stickLift'|'actionLift'|'controlsInset',min=0,max=1,step=.05)=>slider(label,key,prefs[key],min,max,step);
    const keyOptions=(keys:string[])=>keys.map(key=>[key,keyLabel[key]] as const);
    const sections:Record<string,string>={
      graphics:prefPicker('Graphics preset','quality',values(['Low','Medium','High','Ultra']))+
        prefPicker('Frame rate','fps',[[30,'30 FPS'],[60,'60 FPS'],[0,'Unlimited']])+
        rangeFor('Resolution scale','resolution',.5,1.25)+prefPicker('Texture quality','texture',[['auto','Automatic'],['standard','Standard'],['high','High detail']])+
        switchFor('antialias','Anti-aliasing')+
        switchFor('shadows','Dynamic shadows')+switchFor('reflections','Environment reflections')+switchFor('vegetation','Animated vegetation')+
        switchFor('particles','Weather and particles')+switchFor('post','Post-processing')+
        '<p>Measured frame rate <output id="fps-current">—</output></p>'+
        (document.fullscreenEnabled?makeButton('Toggle fullscreen','fullscreen')+'<p id="fullscreen-status" role="status"></p>':''),
      controls:rangeFor('Camera sensitivity','sensitivity',.35,2.2)+rangeFor('Joystick dead zone','deadzone',0,.32,.01)+rangeFor('Joystick size','stickSize',.75,1.25)+
        rangeFor('Action button size','actionSize',.75,1.25)+rangeFor('Control opacity','controlOpacity',.35,1)+switchFor('leftHand','Left-handed touch layout')+
        rangeFor('Joystick height','stickLift',0,.7)+rangeFor('Action cluster height','actionLift',0,.55)+rangeFor('Side inset','controlsInset',0,.65)+
        switchFor('jumpLeft','Jump first in action cluster')+switchFor('haptics','Vibration')+prefPicker('Interact','interact',keyOptions(['KeyE','KeyF','Enter']))+prefPicker('Jump','jump',keyOptions(['Space','KeyQ','KeyX']))+nav('View controls','help'),
      audio:rangeFor('Master volume','volume')+rangeFor('Music','music')+rangeFor('Sound effects','effects')+rangeFor('Ambience','ambience'),
      gameplay:prefPicker('Language','language',[['en','English'],['id','Bahasa Indonesia']])+switchFor('subtitles','Cinematic subtitles')+
        switchFor('largeText','Large subtitle text')+switchFor('reducedMotion','Reduced camera motion')+switchFor('tutorials','Control hints')+
        switchFor('minimap','Minimap')+switchFor('rotateMap','Rotate minimap'),
      online:'<label>Server address <input id="settings-server" type="text" inputmode="url" value="'+safe(localStorage.getItem('lu:server')||remoteDefault)+'" spellcheck="false"></label>'+
        makeButton('Save address','server-save')+makeButton('Check connection','server-check')+nav('Open multiplayer','multiplayer')+'<p id="settings-network-status" role="status"></p>',
    };
    content.innerHTML='<nav class="settings-tabs" aria-label="Settings categories">'+tabs.map(([id,name])=>'<button data-settings-tab="'+id+'" aria-pressed="'+(settingsTab===id)+'">'+name+'</button>').join('')+
      '</nav><section class="settings-grid">'+sections[settingsTab]+'</section>';
    return;
  }
  if(panel==='customize'){
    content.innerHTML=studioMarkup(studioPaint,tr,studioTab,progress.workshop?.gear);
    return;
  }
  if(panel==='credits'){
    content.innerHTML='<p>Little Units · '+safe(__GAME_RELEASE__.version)+' · '+safe(__GAME_RELEASE__.revision.slice(0,7))+'</p><p>Original robot model supplied for Little Units. The soundtrack, game scenes and interface were created for this project.</p><p>Surface materials and HDR lighting by Poly Haven under CC0. Typography uses Inter.</p><p>Built with Three.js, Rapier and Colyseus.</p>';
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
    content.innerHTML='<nav class="journal-rail"><ol>'+chaptersList+'</ol></nav><article class="journal-page"><h3>'+safe(tr(chapters[progress.chapter].title))+'</h3><p class="status-line">'+safe(progress.ending?endingInfo().title:chapters[progress.chapter].hints[progress.step])+'</p>'+
      (progress.ending?makeButton('Read ending','ending'):'<p class="mission-detail">'+safe(tr(note))+'</p>')+(story?'<p><strong>Optional:</strong> '+safe(tr(story.optional))+'</p><p>Community trust · '+trust(progress.story!)+' / 3</p><div class="panel-row">'+nav('Archive and achievements','gallery')+nav('Chapters','story')+'</div>':'<strong>Archive logs '+found.length+' / 6</strong>' +archives)+'</article>';
    return;
  }
  if(panel==='inventory'){
    const scores=Object.entries(progress.records);
    const items=progress.workshop?Object.entries(itemNames).map(([id,label])=>'<div class="item-slot">'+itemImage(id as Item)+'<strong>'+safe(tr(label))+'</strong><small>'+quantity(progress.workshop!,id as Item)+'</small></div>').join(''):'';
    content.innerHTML='<div class="equipment-layout"><section><h3>Materials</h3><div class="inventory-grid">'+items+'</div><div class="panel-row">'+
      (progress.workshop?nav('Crafting','craft')+nav('Workshop','workshop'):'')+nav('Customize robot','customize')+'</div></section><section class="equipment-status"><h3>Equipment</h3>'+
      '<div class="metrics"><div class="metric">'+progress.scrap+' SCRAP</div><div class="metric">'+progress.upgrades+'/3 UPGRADES</div></div>'+
      '<p><strong>Magnet</strong> moves metal cores and weights. <strong>Pulse</strong> powers circuits. Fabricators and repair terminals spend scrap.</p>'+
      (player.cargo?'<p>Carrying a spare battery.</p>':'')+'<details><summary>Race times</summary>'+
      (scores.length?'<ul>'+scores.map(([key,time])=>'<li>'+safe((allStations().find(site=>key.startsWith(site.id+'-'))?.label??'Circuit')+' / '+key.split('-').at(-1))+' · '+time!.toFixed(2)+' s</li>').join('')+'</ul>':'<p>Find a race flag to set a time.</p>')+'</details></section></div>';
    return;
  }
  if(panel==='emotes'){content.innerHTML='<p>Send a preset signal or change your robot’s pose.</p><div class="panel-row">'+emotes.map((signal,i)=>makeButton(signal,'signal-'+i)).join('')+'</div>';return;}
  if(panel==='choice'){content.innerHTML='<p>The house can share a network again, or each unit can go its own way. What will you choose?</p><div class="panel-row">'+makeButton('Reconnect the network','connect-choice',true)+makeButton('Let the units go free','free-choice')+'</div>';return;}
  if(panel==='ending'&&progress.ending){content.innerHTML='<p>'+safe(endingInfo().text)+'</p><div class="panel-row">'+makeButton('Keep exploring','close',true)+makeButton('Main menu','title')+'</div>';return;}
  if(panel==='overwrite') content.innerHTML='<p>Starting again will replace the local solo checkpoint.</p><div class="panel-row">'+makeButton('Start new game','new-solo',true)+makeButton('Start V3 expedition','new-v3')+makeButton('Keep checkpoint','close')+'</div>';
}
function openPanel(name:string){
  if(!panel) beforePanel=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(name==='customize'&&panel!==name){studioPaint={...appliedPaint};studioTab='shell';}
  if(name==='craft'&&panel!==name){craft.reset(atBench(progress,player,locationChapter(progress))?3:2);workshopMessage='';}
  const overlay=el('overlay');
  el('panel').getAnimations().filter(animation=>animation.id==='screen').forEach(animation=>animation.cancel());
  overlay.inert=false;
  if(name==='map'){cancelAnimationFrame(mapAnimation);mapAnimation=0;Object.assign(mapCamera,{x:0,z:0,zoom:1});mapRegion=displayedRegions.indexOf(chapters[locationChapter(progress)].region);}
  panel=name;
  el('overlay').dataset.screen=name;
  el('overlay').dataset.layout=layoutFor(name);
  el('title').inert=true;el('hud').inert=true;
  input.clear();renderPanel();hide('overlay',false);
  if(!prefs.reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const sheet=el('panel');
    const flight=name==='pause'?'translateX(14px)':'translateY(7px)';
    const motion=sheet.animate([{opacity:0,transform:flight},{opacity:1,transform:'none'}],{duration:name==='pause'?210:265,easing:'cubic-bezier(.2,.72,.24,1)'});
    motion.id='screen';
  }
  (el('close').hidden?el('panel-content').querySelector('button'):el('close'))?.focus();
  if(!title) hud();
}
function closePanel(){
  if(!panel) return;
  const previous=panel;
  panel='';
  const overlay=el('overlay'), sheet=el('panel');
  sheet.getAnimations().filter(animation=>animation.id==='screen').forEach(animation=>animation.cancel());
  overlay.inert=true;
  if(prefs.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)hide('overlay',true);
  else{
    const exit=sheet.animate([{opacity:1,transform:'none'},{opacity:0,transform:previous==='pause'?'translateX(9px)':'translateY(5px)'}],{duration:185,easing:'ease-in',fill:'forwards'});
    exit.id='screen';
    exit.onfinish=()=>{hide('overlay',true);exit.cancel();};
  }
  el('title').inert=false;el('hud').inert=false;
  beforePanel?.focus();beforePanel=null;
  if(!title) hud();
}
function connectionStatus(message:string) {
  coopMessage=message;
  if(panel==='multiplayer') text('connection-status',message);
}
interface Frame { progress:Progress; players:Record<string,Player>; time:number }
function setPlayerPaint(){
  player.color=appliedPaint.color;player.expression=appliedPaint.expression;
  player.style={shell:appliedPaint.shell,coating:appliedPaint.coating,badge:appliedPaint.badge};
}
function appearance() {
  if(room)room.send('appearance',{color:appliedPaint.color,expression:appliedPaint.expression,style:appliedPaint,name:playerName});
}
function setRoom(active:Room|NearbyRoom,address:string,generation:number,nearbySave:NearbySaveSlot='nearby'){
  room=active;
  roomCode=active.roomId;
  multiplayer=true;
  awaitedFrame=true;
  if(!(active instanceof NearbyRoom)) sessionStorage.setItem('lu:rejoin',JSON.stringify({token:active.reconnectionToken,address}));
  latency=undefined;pingNext=0;canConfigureRoom=active instanceof NearbyRoom&&active.sessionId==='host';
  active.onMessage('pong',(number:number)=>{
    if(room===active&&number===pingSerial){
      latency=Math.round(performance.now()-pingSent);
      if(panel==='lobby')renderPanel();
    }
  });
  active.onMessage('expedition',(key:string)=>{
    canConfigureRoom=true;
    if(typeof key==='string'&&/^[0-9a-f]{48}$/.test(key)) localStorage.setItem('lu:expedition:'+address,key);
  });
  let nearbySaved='';
  active.onMessage('frame',(frame:Frame)=>{
    if(room!==active) return;
    const own=frame.players[active.sessionId];
    if(!own) return;
    const oldChapter=locationChapter(progress), oldEnding=progress.ending;
    const previousStock=JSON.stringify(progress.workshop?.stock??{});
    const previousWorkshop=JSON.stringify(progress.workshop?.bag)+JSON.stringify(progress.workshop?.pieces)+JSON.stringify(progress.workshop?.gear)+progress.workshop?.expanded+progress.workshop?.access+progress.workshop?.stored+progress.workshop?.paint+progress.workshop?.finish;
    progress=frame.progress;
    if(panel==='craft'&&previousStock!==JSON.stringify(progress.workshop?.stock??{}))renderPanel();
    if((panel==='workshop'||panel==='garage'||panel==='customize')&&previousWorkshop!==JSON.stringify(progress.workshop?.bag)+JSON.stringify(progress.workshop?.pieces)+JSON.stringify(progress.workshop?.gear)+progress.workshop?.expanded+progress.workshop?.access+progress.workshop?.stored+progress.workshop?.paint+progress.workshop?.finish)renderPanel();
    if(active instanceof NearbyRoom&&active.sessionId==='host') {
      const snapshot=JSON.stringify(loadProgress(progress));
      if(snapshot!==nearbySaved) {
        nearbySaved=snapshot;
        void writeSave(loadProgress(progress),nearbySave).catch(()=>{});
      }
    }
    others=new Map(Object.entries(frame.players).filter(([id])=>id!==active.sessionId));
    const signature=JSON.stringify(Object.values(frame.players).map(({color,ready,online,name})=>[color,ready,online,name]))+progress.workshop?.access;
    if(panel==='lobby'&&signature!==lobbySignature)queueMicrotask(()=>{if(panel==='lobby')renderPanel();});
    lobbySignature=signature;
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
  active.onMessage('notice',(message:{text:string})=>{if(room===active){notify(message.text);if(panel==='craft')renderPanel();}});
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
  const address=host?'':nearbyMode==='wifi'?el<HTMLInputElement>('nearby-code').value.trim():el<HTMLInputElement>('nearby-device').value;
  if(!host&&nearbyMode==='wifi'&&!/^\d{1,3}(\.\d{1,3}){3}:\d{1,5}\/\d{6}$/.test(address)){
    connectionStatus('nearby-code');return;
  }
  connecting=true;connectionStatus('Connecting…');
  const generation=++rejoinGeneration;
  try {
    const nearbySave:NearbySaveSlot=roomMission==='free'?'nearby-free-'+roomDistrict as NearbySaveSlot:roomMission==='mechanical'?'nearby-mechanical':'nearby';
    const previous=host?await readSave(nearbySave).catch(()=>null):null;
    const joined=await NearbyRoom.open(nearbyMode,host,address,previous??newExpedition(roomMission,roomDifficulty,roomDistrict));
    if(generation!==rejoinGeneration){void joined.leave();return;}
    setRoom(joined,'',generation,nearbySave);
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
        await client.create('expedition',kind==='resume-room'?{resumeKey:localStorage.getItem('lu:expedition:'+address)}:{difficulty:roomDifficulty,mission:roomMission,district:roomDistrict});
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
  if(target.dataset.studioTab&&panel==='customize'){studioTab=target.dataset.studioTab;renderPanel();el('panel-content').querySelector<HTMLElement>('[data-studio-tab="'+studioTab+'"]')?.focus({preventScroll:true});return;}
  if(target.dataset.paint&&panel==='customize'){
    studioPaint=readPaint({...studioPaint,[target.dataset.paint]:Number(target.dataset.tone)});
    renderPanel();return;
  }
  if(target.dataset.worldMode){draft.mode=target.dataset.worldMode as WorldMode;renderPanel();el('panel-content').querySelector<HTMLElement>('[data-world-mode="'+draft.mode+'"]')?.focus({preventScroll:true});return;}
  if(target.dataset.presetLoad!==undefined){const saved=preset(Number(target.dataset.presetLoad));if(saved){studioPaint={...saved};renderPanel();}return;}
  if(target.dataset.presetSave!==undefined){try{preset(Number(target.dataset.presetSave),studioPaint);renderPanel();text('studio-status','Preset saved.');}catch{text('studio-status','Could not save this preset.');}return;}
  if(target.dataset.hotbar!==undefined){equipped=Number(target.dataset.hotbar);renderHotbar();return;}
  if(target.dataset.ingredient){const id=target.dataset.ingredient as import('../shared/crafting.js').Item;craft.selected=craft.selected===id?undefined:id;renderPanel();return;}
  if(target.dataset.craftCell!==undefined){craft.place(Number(target.dataset.craftCell));renderPanel();return;}
  if(target.dataset.recipe){craft.reset(Number(target.dataset.gridSize));craft.choose(target.dataset.recipe);renderPanel();return;}
  if(target.dataset.craftStorage&&craft.selected){perform({kind:target.dataset.craftStorage,id:target.dataset.crate!,choice:craft.selected+','+craft.stackLimit});return;}
  if(target.dataset.craftAction){
    const action=target.dataset.craftAction;
    if(action==='one'||action==='max'){perform({kind:'craft-grid',id:action+'-'+craft.size,choice:craft.encoded});return;}
    if(action==='fill'&&progress.workshop)craft.fill(progress.workshop,progress.field?.mode==='creative');
    else if(action==='book')craft.book=!craft.book;
    else craft.reset(action==='bench'?3:action==='personal'?2:craft.size);
    renderPanel();return;
  }
  if(target.dataset.worldAction){void worldAction(target.dataset.worldAction,target.dataset.worldId);return;}
  if(target.dataset.mapScale){adjustMap(target.dataset.mapScale);return;}
  if(target.dataset.mapLevel==='all'||target.dataset.mapLevel==='ground'||target.dataset.mapLevel==='upper'){mapLevel=target.dataset.mapLevel;renderPanel();redrawMap();return;}
  if(target.dataset.mapFilter!==undefined){mapFilter=target.dataset.mapFilter as Filter;renderPanel();redrawMap();return;}
  if(target.dataset.settingsTab){settingsTab=target.dataset.settingsTab;renderPanel();return;}
  const control=target.dataset.toggle as 'jumpLeft'|'antialias'|'shadows'|'reflections'|'vegetation'|'particles'|'post'|'haptics'|'minimap'|'rotateMap'|'tutorials'|'leftHand'|'subtitles'|'largeText'|'reducedMotion'|undefined;
  if(control){applyPrefs(control,!prefs[control]);target.setAttribute('aria-checked',String(prefs[control]));return;}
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
    if(selected){slot=selected;save=saves.get(slot)??null;renderPanel();}
    return;
  }
  if(target.dataset.replay!==undefined&&!multiplayer){
    const source=title?save:progress;
    const edition=source&&restartStory(source,Number(target.dataset.replay));
    if(edition){replay={chapter:edition.chapter,elapsed:0};start(edition,activeWorld);}
    return;
  }
  if(target.dataset.track!==undefined){trackedStation=target.dataset.track;closePanel();return;}
  if(target.dataset.map!==undefined){mapRegion=Number(target.dataset.map);Object.assign(mapCamera,{x:0,z:0,zoom:1});renderPanel();return;}
  const panelName=target.dataset.panel;
  if(panelName){audioOn(prefs.volume,prefs.music,prefs.effects,prefs.ambience);cue('select');openPanel(panelName);return;}
  const name=target.dataset.action;
  if(!name)return;
  if(name==='play'){if(worlds.has(lastWorld))openPanel('worlds');else if(save)openPanel('story');else start(newProgress());return;}
  if(name==='fullscreen'){
    void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{const status=el('fullscreen-status');if(status)status.textContent=tr('Fullscreen is unavailable.');});
    return;
  }
  if(name==='server-save'||name==='server-check'){
    const status=el('settings-network-status'),address=el<HTMLInputElement>('settings-server').value.trim().replace(/\/$/,'');
    let uri:URL;
    try {uri=new URL(address);if(!['https:','http:','ws:','wss:'].includes(uri.protocol))throw new Error();}
    catch {status.textContent=tr('Enter a valid server address.');return;}
    if(name==='server-save'){localStorage.setItem('lu:server',address);status.textContent=tr('Server address saved.');return;}
    uri.protocol=uri.protocol==='ws:'?'http:':uri.protocol==='wss:'?'https:':uri.protocol;
    uri.pathname='/health';uri.search='';
    const now=performance.now();
    status.textContent=tr('Checking connection…');
    void fetch(uri,{signal:AbortSignal.timeout(5000),cache:'no-store'}).then(async response=>{
      if(!response.ok || (await response.json()).status!=='ok')throw new Error();
      status.textContent=tr('Server reachable')+' · '+Math.round(performance.now()-now)+' ms';
    }).catch(()=>{status.textContent=tr('Could not reach the server health endpoint.');});
    return;
  }
  if(name==='studio-reset'){studioPaint={...factoryPaint};renderPanel();return;}
  if(name==='studio-turn'||name==='studio-near'||name==='studio-far'){view.moveStudio(name==='studio-turn'?.45:0,name==='studio-near'?-.3:name==='studio-far'?.3:0);return;}
  if(name==='studio-apply'){
    try{localStorage.setItem('lu:chassis',JSON.stringify(studioPaint));}catch{text('studio-status','Could not save this appearance.');return;}
    appliedPaint={...studioPaint};setPlayerPaint();appearance();text('studio-status','Appearance applied.');return;
  }
  if(name==='world-import-file'){el<HTMLInputElement>('world-import').click();return;}
  if(name==='world-create'||name==='world-delete-confirm'||name==='world-rename-confirm'){void worldAction(name,selectedWorld);return;}
  if(name==='clear-waypoint'){
    const current=locationChapter(progress);
    waypoints.delete(chapters[current].region===displayedRegions[mapRegion]?current:travelChapters(progress.chapter)[mapRegion]);
    redrawMap();return;
  }
  if(name==='restart'){openPanel('overwrite');return;}
  if(name==='plus'){
    const source=title?save:progress, next=source&&restartStory(source);
    if(next){replay=null;start(next,activeWorld);void persist();}
    return;
  }
  if(name==='film-pause'||name==='film-skip'||name==='film-replay'){
    if(panel)closePanel();
    perform({kind:'scene',id:name==='film-pause'?(film()?.pausedAt===undefined?'pause':'resume'):name.slice(5)});
    return;
  }
  if(name==='continue'){const world=target.id==='continue'?worlds.get(lastWorld):undefined;if(world)start(world.progress,world);else if(save)start(save);return;}
  if(name==='new-solo'||name==='new-v3'){start(newProgress(name==='new-v3'?3:4));void persist();return;}
  if(name==='ready'){room?.send('ready',!player.ready);return;}
  if(name==='interact'){interact();return;}
  if(name==='equipment'){useEquipment();return;}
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
    if(activeWorld){start(activeWorld.progress,activeWorld);return;}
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
  const target=event.target as HTMLInputElement;
  if(target.id==='craft-split'){craft.stackLimit=Math.max(1,Math.min(64,parseInt(target.value,10)||1));return;}
  if(target.id==='world-import'){
    const file=(target as HTMLInputElement).files?.[0];
    if(file)void importWorldFile(file);
    return;
  }
  if(target.id==='world-name'&&panel==='world-new')draft.name=target.value;
  if(target.id==='world-region'){draft.region=Number(target.value);renderPanel();return;}
  if(target.id==='world-difficulty'){draft.difficulty=target.value as Difficulty;renderPanel();return;}
  if(target.id==='player-name'){playerName=callsign(target.value);try{localStorage.setItem('lu:player-name',playerName);}catch{}return;}
  if(target.id==='room-mission'){roomMission=target.value;hide('room-district-field',roomMission!=='free');return;}
  if(target.id==='room-district'){roomDistrict=Number(target.value);return;}
  if(target.id==='room-difficulty'){roomDifficulty=target.value as Difficulty;return;}
  if(target.id==='world-inventory'){draft.inventory=target.value;return;}
  if(target.id==='base-kind'&&Object.hasOwn(modules,target.value)){buildKind=target.value as Module;renderPanel();return;}
  if(target.id==='base-turn'){buildTurn=Number(target.value);return;}
  switch(target.dataset.pref) {
    case 'fps':applyPrefs('fps',target.value==='60'?60:target.value==='0'?0:30);window.LittleUnitsNearby?.frameRate(prefs.fps);break;
    case 'language':applyPrefs('language',target.value==='id'?'id':'en');refreshLanguage();renderPanel();break;
    case 'quality':applyPrefs('quality',Number(target.value));break;
    case 'texture':applyPrefs('texture',target.value==='standard'||target.value==='high'?target.value:'auto');break;
    case 'volume':case 'music':case 'effects':case 'ambience':applyPrefs(target.dataset.pref,Number(target.value));break;
    case 'subtitles':case 'largeText':case 'reducedMotion':applyPrefs(target.dataset.pref,(target as HTMLInputElement).checked);break;
    case 'sensitivity':case 'resolution':case 'deadzone':case 'stickSize':case 'actionSize':case 'controlOpacity':case 'stickLift':case 'actionLift':case 'controlsInset':applyPrefs(target.dataset.pref,Number(target.value));break;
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
  const elements=[...el('panel').querySelectorAll<HTMLElement>('button:not([disabled]),input:not([type=hidden]),summary,[tabindex="0"]')].filter(element=>!element.closest('[hidden]')&&element.getClientRects().length>0);
  if(event.shiftKey&&document.activeElement===elements[0]){event.preventDefault();elements.at(-1)?.focus();}
  else if(!event.shiftKey&&document.activeElement===elements.at(-1)){event.preventDefault();elements[0]?.focus();}
});
function adjustMap(action:string){
  cancelAnimationFrame(mapAnimation);mapAnimation=0;
  const svg=document.getElementById('survey-plan');
  const from=svg?.getAttribute('viewBox')?.split(' ').map(Number);
  if(action==='reset')Object.assign(mapCamera,{x:0,z:0,zoom:1});
  else mapCamera.zoom=Math.max(1,Math.min(4,mapCamera.zoom*(action==='in'?1.3:1/1.3)));
  if(!svg||!from||prefs.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches){redrawMap();return;}
  const to=mapView(),started=performance.now();
  function move(now:number){
    const t=Math.min(1,(now-started)/250),weight=1-(1-t)**3;
    if(!svg!.isConnected||panel!=='map'){mapAnimation=0;return;}
    svg!.setAttribute('viewBox',to.map((value,i)=>from![i]+(value-from![i])*weight).join(' '));
    mapAnimation=t<1?requestAnimationFrame(move):0;
  }
  mapAnimation=requestAnimationFrame(move);
}
const mapInput=el('panel-content');
let studioDrag:{id:number;x:number}|undefined;
mapInput.addEventListener('pointerdown',event=>{
  const region=(event.target as Element).closest<HTMLElement>('#studio-orbit');
  if(!region||!ready)return;
  region.setPointerCapture(event.pointerId);studioDrag={id:event.pointerId,x:event.clientX};
});
mapInput.addEventListener('pointermove',event=>{
  if(!studioDrag||event.pointerId!==studioDrag.id)return;
  view.moveStudio((studioDrag.x-event.clientX)*.013,0);studioDrag.x=event.clientX;
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])mapInput.addEventListener(type,()=>{studioDrag=undefined;});
mapInput.addEventListener('wheel',event=>{
  if((event.target as Element).closest('#studio-orbit')){event.preventDefault();view.moveStudio(0,event.deltaY*.004);}
},{passive:false});
mapInput.addEventListener('keydown',event=>{
  if((event.target as HTMLElement).id!=='studio-orbit')return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();view.moveStudio(event.key==='ArrowLeft'?.18:-.18,0);}
  if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();view.moveStudio(0,event.key==='ArrowUp'?-.21:.21);}
});
mapInput.addEventListener('dragstart',event=>{
  const ingredient=(event.target as HTMLElement).closest<HTMLElement>('[data-ingredient]');
  if(ingredient&&!ingredient.hasAttribute('disabled'))event.dataTransfer?.setData('text/plain',ingredient.dataset.ingredient!);
});
mapInput.addEventListener('dragover',event=>{if((event.target as HTMLElement).closest('[data-craft-cell]'))event.preventDefault();});
mapInput.addEventListener('drop',event=>{
  const cell=(event.target as HTMLElement).closest<HTMLElement>('[data-craft-cell]'),id=event.dataTransfer?.getData('text/plain');
  if(!cell||!id||!['a','f','c','w','g','b','e','r','p'].includes(id))return;
  event.preventDefault();craft.place(Number(cell.dataset.craftCell),id as import('../shared/crafting.js').Item);renderPanel();
});
mapInput.addEventListener('pointerdown',event=>{
  const svg=(event.target as Element).closest<SVGSVGElement>('#survey-plan');
  if(!svg||event.button!==0)return;
  cancelAnimationFrame(mapAnimation);mapAnimation=0;
  svg.setPointerCapture(event.pointerId);
  mapDrag={id:event.pointerId,x:event.clientX,y:event.clientY,changed:false};
});
mapInput.addEventListener('pointermove',event=>{
  if(!mapDrag||mapDrag.id!==event.pointerId)return;
  const svg=document.querySelector<SVGSVGElement>('#survey-plan');
  const matrix=svg?.getScreenCTM();
  if(!matrix)return;
  const scale=1/matrix.a;
  const dx=event.clientX-mapDrag.x,dz=event.clientY-mapDrag.y;
  if(!mapDrag.changed&&Math.hypot(dx,dz)<5)return;
  mapDrag.changed=true;
  mapCamera.x=Math.max(-19,Math.min(19,mapCamera.x-dx*scale));
  mapCamera.z=Math.max(-15,Math.min(15,mapCamera.z-dz*scale));
  mapDrag.x=event.clientX;mapDrag.y=event.clientY;redrawMap();
});
mapInput.addEventListener('pointerup',event=>{
  if(!mapDrag||mapDrag.id!==event.pointerId)return;
  if(!mapDrag.changed){
    const svg=document.getElementById('survey-plan') as unknown as SVGSVGElement;
    const matrix=svg.getScreenCTM();
    if(matrix){
      const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      if(Math.abs(point.x)<18.6&&Math.abs(point.y)<15.2){
        const current=locationChapter(progress);
        const chapter=chapters[current].region===displayedRegions[mapRegion]?current:travelChapters(progress.chapter)[mapRegion];
        waypoints.set(chapter,[point.x,point.y]);redrawMap();
      }
    }
  }
  mapDrag=undefined;
});
mapInput.addEventListener('pointercancel',()=>{mapDrag=undefined;});
mapInput.addEventListener('wheel',event=>{if((event.target as Element).closest('#survey-plan')){event.preventDefault();adjustMap(event.deltaY<0?'in':'out');}},{passive:false});
window.addEventListener('little-units-export',event=>{
  worldNotice=(event as CustomEvent<string>).detail==='saved'?'World exported.':'Could not export this world.';
  if(panel==='worlds')renderPanel();
});
async function importWorldFile(file:File){
  if(worldBusy)return;
  worldBusy=true;
  try{
    if(file.size>512_000)throw new Error('Save file is too large.');
    const world=importWorld(await file.text());
    await writeWorld(world);worlds.set(world.id,world);worldNotice='World imported.';
  }catch(error){worldNotice=error instanceof Error?error.message:'Could not import this world.';}
  finally{worldBusy=false;if(panel==='worlds')renderPanel();}
}
async function worldAction(action:string,id?:string){
  if(worldBusy)return;
  const world=id?worlds.get(id):undefined;
  worldNotice='';
  if(!ready)return;
  if(action==='open'&&world){start(world.progress,world);return;}
  if((action==='rename'||action==='delete')&&world){selectedWorld=world.id;openPanel('world-'+action);return;}
  if(action==='export'&&world){
    const name='little-units-'+world.id.slice(0,8)+'.json',json=JSON.stringify({format:'little-units-world-v1',world});
    if(window.LittleUnitsFiles){window.LittleUnitsFiles.exportWorld(name,json);return;}
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);return;
  }
  worldBusy=true;
  try{
    if(action==='world-create'){
      const created=makeWorld(draft.name,draft.mode,draft.difficulty,draft.region,draft.inventory);
      await writeWorld(created);worlds.set(created.id,created);draft.name='';start(created.progress,created);return;
    }
    if(action==='duplicate'&&world){
      const copy=copyWorld(world);await writeWorld(copy);worlds.set(copy.id,copy);worldNotice='World duplicated.';
    }
    if(action==='world-rename-confirm'&&world){
      const name=worldName(el<HTMLInputElement>('world-name').value);
      if(!name)throw new Error('Enter a world name.');
      const next={...world,name};await writeWorld(next);worlds.set(world.id,next);openPanel('worlds');
    }
    if(action==='world-delete-confirm'&&world){
      await deleteWorld(world.id);worlds.delete(world.id);
      if(lastWorld===world.id){lastWorld='';localStorage.removeItem('lu:last-world');button('continue').disabled=!save&&!worlds.has(lastWorld);}
      openPanel('worlds');
    }
  }catch(error){worldNotice=error instanceof Error?error.message:'Could not save the world.';}
  finally{worldBusy=false;if(panel.startsWith('world'))renderPanel();}
}
function frame(now:number){
  requestAnimationFrame(frame);
  if(document.hidden){lastTime=now;renderClock.reset();return;}
  const elapsed=(now-(lastTime||now-16.6))/1000;
  const dt=Math.min(.25,elapsed);
  lastTime=now;
  if(!ready)return;
  if(room&&now>=pingNext){pingNext=now+3500;pingSent=now;room.send('ping',++pingSerial);}
  const playing=!title&&!panel&&!photo;
  if(playing&&activeWorld&&!replay){
    const lived=Math.min(elapsed,5);
    worldSeconds+=lived;worldAutosave+=lived;
    if(worldAutosave>=20){worldAutosave=0;void persist();}
  }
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
  if(!title){hud();surveyFrame(draw);}
  if(panel==='settings'&&settingsTab==='graphics') text('fps-current',renderClock.actual?renderClock.actual+' FPS':'—');
  {
    const region=title?'workshop':chapters[locationChapter(progress)].region;
    const camera=view.camera.position;
    const direction=view.camera.getWorldDirection(view.audioForward);
    audioFrame(draw,player,region,!!film(),title||!!panel||film()?.pausedAt!==undefined,others.values(),
      [camera.x,camera.y,camera.z],[direction.x,direction.y,direction.z],region==='garden'&&climate(locationChapter(progress),worldTime,region).weather==='rain');
  }
  if(panel==='customize'){
    view.renderStudio(draw,{...player,style:studioPaint,color:studioPaint.color,expression:studioPaint.expression},prefs.reducedMotion);
    return;
  }
  if(panel==='lobby'){view.renderLobby(draw,[player,...others.values()],prefs.reducedMotion);return;}
  if(panel&&['worlds','world-new','map','journal','inventory','workshop','craft','lobby','multiplayer','story','credits','help'].includes(panel))return;
  view.render(draw,title?now/1000:worldTime+(multiplayer?Math.min(.11,Math.max(0,now-networkFrameAt)/1000):0),progress,player,others,input.radius,input.rotation,input.pitch,title,prefs.fps,trackedStation,prefs.reducedMotion,waypoints.get(locationChapter(progress)));
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready&&!title&&activeWorld)void persist();});
async function boot(){
  document.body.classList.toggle('left-hand',prefs.leftHand);
  refreshLanguage();
  document.body.classList.toggle('large-subtitles',prefs.largeText);
  window.LittleUnitsNearby?.frameRate(prefs.fps);
  try {
    const results=await Promise.allSettled([loadRobot(),initPhysics(),Promise.all(soloSlots.map(async id=>[id,await readSave(id)] as const)),readWorlds(),prepareWorkshop(prefs.quality<2)]);
    if(results[0].status==='rejected')throw results[0].reason;
    if(results[1].status==='rejected')throw results[1].reason;
    if(results[4].status==='rejected')throw results[4].reason;
    if(results[2].status==='fulfilled'){
      for(const [id,value] of results[2].value)if(value)saves.set(id,value);
      save=saves.get(slot)??null;
    }
    else {saveReadable=false;saveStatus='Local storage is unavailable.';}
    if(results[3].status==='fulfilled')for(const world of results[3].value)worlds.set(world.id,world);
    try{lastWorld=localStorage.getItem('lu:last-world')??'';}catch{ /* Local storage is optional. */ }
    physics=new Physics();
    view=new View(el<HTMLCanvasElement>('world'),prefs.quality);
    view.configure(prefs);
    setPlayerPaint();
    applyControlStyle();
    ready=true;
    button('play').disabled=false;
    button('continue').disabled=!save&&!worlds.has(lastWorld);
    if(panel.startsWith('world')||panel==='story')renderPanel();
    if(saveStatus)notify(saveStatus);
    hide('loading-screen',true);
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
