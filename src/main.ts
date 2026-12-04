import './style.css';
import type { Room } from 'colyseus.js';
import { chapters, colors, emotes, expressions, finales, raceRoute, regions, stationsFor } from '../shared/campaign.js';
import type { Station } from '../shared/campaign.js';
import { act, batteryCapacity, goal, locationChapter, nearby, neutral, newPlayer, newProgress, surveyChapters, tickRace } from '../shared/rules.js';
import type { Action, Drive, Player, Progress } from '../shared/rules.js';
import { checkpointPlayer, fixedStep, initPhysics, Physics } from '../shared/physics.js';
import { loadRobot } from './robot.js';
import { View } from './view.js';
import { Input } from './input.js';
import { prefsRead, readSave, writeSave } from './storage.js';
import type { Prefs } from './storage.js';
import { audioOn, audioVolume, cue } from './audio.js';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const button=(id:string)=>el<HTMLButtonElement>(id);
const hide=(id:string,hidden:boolean)=>{el(id).hidden=hidden;};
const text=(id:string,value:string)=>{const element=el(id);if(element.textContent!==value) element.textContent=value;};
const safe=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]!);
const prefs=prefsRead();
const android=import.meta.env.MODE==='android';
const remoteDefault=(import.meta.env.VITE_MULTIPLAYER_URL as string|undefined) ||
  (android?'':import.meta.env.DEV?location.protocol+'//'+location.hostname+':2567':location.origin);
const verbs:Record<Station['verb'],string>={talk:'Talk',use:'Use',magnet:'Magnet',pulse:'Pulse',plate:'Close circuit',collect:'Recover',choose:'Choose',race:'Start race',build:'Fabricate',vehicle:'Drive',repair:'Repair',climb:'Climb',rest:'Rest',push:'Push',carry:'Pick up',deliver:'Insert battery'};
const keyLabel:Record<string,string>={KeyE:'E',KeyF:'F',Enter:'Enter',Space:'Space',KeyQ:'Q',KeyX:'X'};
const panelTitles:Record<string,[string,string]>={
  pause:['Expedition','Paused'],settings:['System setup','Settings'],multiplayer:['Expedition network','Multiplayer'],map:['House survey','World map'],
  journal:['Mission records','Journal'],inventory:['Equipment bay','Inventory'],customize:['Display calibration','Customize'],emotes:['Short-range comms','Signals'],
  help:['Field manual','Controls'],choice:['Final decision','The network'],ending:['Campaign complete','Homecoming'],overwrite:['Solo checkpoint','New expedition'],
};
let view:View,physics:Physics;
let ready=false;
let title=true;
let panel='';
let beforePanel:HTMLElement|null=null;
let save:Progress|null=null;
let saveReadable=true;
let progress=newProgress();
let player=newPlayer();
let others=new Map<string,Player>();
let room:Room|null=null;
let multiplayer=false;
let roomCode='';
let connecting=false;
let rejoinGeneration=0;
let awaitedFrame=false;
let lastTime=0;
let worldTime=0;
let frameBudget=0;
let netBudget=0;
let toastTimer=0;
let regionTimer=0;
let saveStatus='';
let mapRegion=0;
let coopMessage='';
const displayedRegions=surveyChapters.map(index=>chapters[index].region);

const input=new Input(prefs,()=>!title&&!panel&&ready,code=>{
  if(!ready) return;
  if(code==='Escape') {
    if(panel) closePanel();
    else if(!title) openPanel('pause');
    return;
  }
  if(title||panel) return;
  if(code===prefs.interact) interact();
  if(code==='KeyJ') openPanel('journal');
  if(code==='KeyM') openPanel('map');
  if(code==='KeyI') openPanel('inventory');
  if(code==='KeyR') openPanel('emotes');
  if(code==='KeyC') input.orient();
});

function notify(value:string) {
  if(!value) return;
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
  text('chapter','CHAPTER '+String(progress.chapter+1).padStart(2,'0')+' / 08');
  text('mission-title',chapter.title);
  text('objective',progress.ending?'Expedition complete. Revisit districts from the world map.':chapter.hints[progress.step]);
  const charge=Math.round(player.battery/batteryCapacity(progress)*100);
  text('battery-value',charge+'%');el<HTMLMeterElement>('battery').value=charge;
  const site=nearby(progress,player);
  const location=player.vehicle&&site?.verb!=='race'?null:site;
  const verb=location?verbs[location.verb]:player.vehicle?'Exit cart':'';
  hide('prompt',!verb||Boolean(panel));
  text('action-key',keyLabel[prefs.interact]);
  text('action-label',verb);
  text('action-name',location?.label??'RC Cart');
  text('touch-action',player.vehicle&&!location?'EXIT':location?location.verb==='pulse'?'PULSE':location.verb==='magnet'?'PULL':'ACT':'ACT');
  button('touch-action').disabled=!verb;
  hide('squad',!multiplayer);
  if(multiplayer) text('squad',room?'CODE '+roomCode+' · '+(1+[...others.values()].filter(p=>p.online).length)+'/4':'RECONNECTING…');
  hide('race-hud',!player.race);
  if(player.race) text('race-hud',(player.race.gate+1)+' / '+raceRoute(player.race.station).length+'   ·   '+player.race.time.toFixed(1)+' s');
}
async function persist(manual=false) {
  if(multiplayer) return;
  try {
    await writeSave(progress);
    save=structuredClone(progress);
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
  if(key==='volume') audioVolume(prefs.volume);
  if(key==='color'||key==='expression'){
    player.color=prefs.color;player.expression=prefs.expression;appearance();
  }
}
function start(expedition:Progress) {
  audioOn(prefs.volume);
  if(!multiplayer) {
    progress=structuredClone(expedition);
    physics.remove(player);
    player=checkpointPlayer(progress);
    player.color=prefs.color;player.expression=prefs.expression;
    physics.setChapter(locationChapter(progress));
    physics.reconcile(player);
  }
  title=false;
  hide('title',true);hide('hud',false);document.body.classList.add('in-game');
  input.orient();closePanel();hud();announceRegion();
}
function toTitle(){
  if(!multiplayer&&!title) void persist();
  const previous=room;
  room=null;multiplayer=false;roomCode='';others.clear();awaitedFrame=false;
  rejoinGeneration++;
  if(previous) {
    sessionStorage.removeItem('lu:rejoin');
    void previous.leave();
  }
  title=true;closePanel();hide('hud',true);hide('title',false);document.body.classList.remove('in-game');
  button('play').focus();
}
function perform(action:Action){
  if(multiplayer){if(room) room.send('action',action);return;}
  const beforeChapter=locationChapter(progress), before=JSON.stringify(progress);
  notify(act(progress,player,[player],action));
  if(beforeChunk(beforeChapter)) physics.setChapter(locationChapter(progress));
  if(before!==JSON.stringify(progress)) void persist();
  if(progress.ending&&action.kind==='choose') openPanel('ending');
  hud();
}
function beforeChunk(old:number){
  if(old===locationChapter(progress)) return false;
  input.clear();input.orient();
  announceRegion();return true;
}
function interact(){
  if(title||panel||!ready)return;
  const site=nearby(progress,player);
  if(player.vehicle&&site?.verb!=='race'){perform({id:'',kind:'exit'});return;}
  if(!site) return;
  if(site.verb==='choose'&&goal(progress)===site.id&&!progress.ending){openPanel('choice');return;}
  perform({id:site.id,kind:site.verb});
}

function choiceList(values:readonly string[],selected:number){
  return values.map((value,i)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+value+'</option>').join('');
}
function mapMarkup() {
  const id=displayedRegions[mapRegion],current=chapters[locationChapter(progress)].region;
  const same=id===current,region=regions[id];
  const dots=same?stationsFor(locationChapter(progress)).filter(site=>!site.secret&&!progress.collected.includes(site.id)):[];
  const marker=(x:number,z:number,ours:boolean)=>'<circle cx="'+x+'" cy="'+z+'" r="'+(ours?.34:.29)+'" fill="'+(ours?'#e9ead6':'#94bda6')+'"><title>'+(ours?'Your unit':'Squad unit')+'</title></circle>';
  const rects=region.solids.map(({p,size})=>'<rect x="'+(p[0]-size[0]/2)+'" y="'+(p[2]-size[2]/2)+'" width="'+size[0]+'" height="'+size[2]+'" fill="#5b6255"/>').join('');
  const pins=dots.map(site=>'<rect x="'+(site.p[0]-.24)+'" y="'+(site.p[2]-.24)+'" width=".48" height=".48" fill="'+(site.id===goal(progress)?'#f1bc78':'#7e8979')+'"><title>'+safe(site.label)+'</title></rect>').join('');
  return '<div class="map-links">'+displayedRegions.map((key,i)=>'<button data-map="'+i+'" aria-pressed="'+(i===mapRegion)+'">'+safe(regions[key].name.replace('The ',''))+'</button>').join('')+'</div>'
    +'<div class="map-wrap"><svg role="img" aria-label="'+safe(region.name)+' floor plan" viewBox="-12 -13 24 25"><rect x="-11" y="-12" width="22" height="23" fill="#27362a" stroke="#71806c" stroke-width=".1"/>'
    +'<path d="M-11 0h22M0-12v23M-11-6h22M-11 6h22" fill="none" stroke="#65735d" stroke-opacity=".38" stroke-width=".07" stroke-dasharray=".3 .25"/>'+rects+pins+
    (same?marker(player.x,player.z,true)+[...others.values()].filter(p=>p.online).map(p=>marker(p.x,p.z,false)).join(''):'')+'</svg></div><p>'+safe(region.subtitle)+(same?' · Amber marks your current objective.':'')+'</p>'+
    (progress.ending&&!same?'<button data-action="travel">Travel to '+safe(region.name.replace(/^The /,''))+'</button>':'');
}
function renderPanel(){
  const content=el('panel-content');
  const [tag,heading]=panelTitles[panel];
  text('panel-tag',tag);text('panel-title',panel==='ending'&&progress.ending?finales[progress.ending].title:heading);
  const makeButton=(name:string,actName:string,primary=false)=>'<button '+(primary?'class="primary" ':'')+'data-action="'+actName+'">'+name+'</button>';
  const nav=(name:string,id:string)=>'<button data-panel="'+id+'">'+name+'</button>';
  if(panel==='multiplayer'){
    content.replaceChildren(el<HTMLTemplateElement>('multiplayer-template').content.cloneNode(true));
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
  if(panel==='pause'){
    content.innerHTML='<p>'+ (multiplayer?'Room '+safe(roomCode)+' · The expedition keeps running.':'Your solo expedition is paused.')+'</p><div class="panel-row">'+
      makeButton('Resume','close',true)+(multiplayer?makeButton('Copy room code','copy'):makeButton('Save checkpoint','save')+makeButton('Load checkpoint','reload'))+
      '</div><div class="panel-row">'+nav('Settings','settings')+nav('Customize','customize')+nav('Journal','journal')+nav('Controls','help')+'</div>'+makeButton('Main menu','title')+
      '<p class="form-status" id="pause-status" role="status"></p>';
    return;
  }
  if(panel==='settings'){
    content.innerHTML='<label>Graphics preset<select data-pref="quality">'+choiceList(['Low','Medium','High','Ultra'],prefs.quality)+'</select></label>'+
      '<label>Camera sensitivity<input type="range" data-pref="sensitivity" min=".35" max="2.2" step=".05" value="'+prefs.sensitivity+'"></label>'+
      '<label>Audio volume<input type="range" data-pref="volume" min="0" max="1" step=".05" value="'+prefs.volume+'"></label>'+
      '<div class="panel-row"><label class="grow">Interact<select data-pref="interact">'+['KeyE','KeyF','Enter'].map(key=>'<option value="'+key+'"'+(prefs.interact===key?' selected':'')+'>'+keyLabel[key]+'</option>').join('')+'</select></label>'+
      '<label class="grow">Jump<select data-pref="jump">'+['Space','KeyQ','KeyX'].map(key=>'<option value="'+key+'"'+(prefs.jump===key?' selected':'')+'>'+keyLabel[key]+'</option>').join('')+'</select></label></div>'+
      '<label class="panel-row"><span>Left-handed touch layout <input data-pref="leftHand" type="checkbox" '+(prefs.leftHand?'checked':'')+'></span></label>'+
      '<div class="panel-row">'+nav('Customize robot','customize')+nav('View controls','help')+'</div>';
    return;
  }
  if(panel==='customize'){
    content.innerHTML='<label>Display color<select data-pref="color">'+choiceList(colors,prefs.color)+'</select></label>'+
      '<label>Screen expression<select data-pref="expression">'+choiceList(expressions,prefs.expression)+'</select></label>';
    return;
  }
  if(panel==='help'){
    content.innerHTML='<ul><li><strong>Move:</strong> WASD or arrow keys. Hold Shift to sprint.</li><li><strong>Look:</strong> Drag to orbit, scroll to zoom, or press C to reset.</li><li><strong>Jump:</strong> '+keyLabel[prefs.jump]+'.</li><li><strong>Use the nearby action:</strong> '+keyLabel[prefs.interact]+' activates the indicated tool, terminal, or conversation.</li><li><strong>Touch:</strong> Left stick to move, drag the right side to look, and use Run, Act, and Jump. Settings can swap sides.</li><li><strong>Field panels:</strong> M map, J journal, I inventory, R signals, Esc pause.</li></ul>';
    return;
  }
  if(panel==='map'){content.innerHTML=mapMarkup();return;}
  if(panel==='journal'){
    const found=Object.values(regions).flatMap(region=>region.stations).filter(site=>site.secret&&progress.collected.includes(site.id));
    const chaptersList=chapters.map((chapter,i)=>'<li class="'+(i<progress.chapter||progress.ending?'journal-done':'')+'" aria-current="'+(i===progress.chapter&&!progress.ending)+'">'+safe(chapter.title)+'</li>').join('');
    const archives=found.length?'<ul>'+found.map(site=>'<li>'+safe(site.text??site.label)+'</li>').join('')+'</ul>':'<p>Explore beyond the marked route to find archive logs.</p>';
    content.innerHTML='<ol>'+chaptersList+'</ol><p class="status-line">'+safe(progress.ending?finales[progress.ending].title:chapters[progress.chapter].hints[progress.step])+'</p>'+
      (progress.ending?makeButton('Read ending','ending'):'')+'<strong>Archive logs '+found.length+' / 6</strong>'+archives;
    return;
  }
  if(panel==='inventory'){
    const scores=Object.entries(progress.records);
    content.innerHTML='<div class="metrics"><div class="metric">'+progress.scrap+' SCRAP</div><div class="metric">'+progress.upgrades+'/3 UPGRADES</div></div>'+
      '<p><strong>Magnet</strong> moves metal cores and weights. <strong>Pulse</strong> powers circuits. Fabricators and repair terminals spend scrap.</p>'+(player.cargo?'<p>Carrying a spare battery.</p>':'')+''+
      '<div class="panel-row">'+nav('Customize robot','customize')+'</div><strong>Race times</strong>'+
      (scores.length?'<ul>'+scores.map(([key,time])=>'<li>'+safe((Object.values(regions).flatMap(r=>r.stations).find(site=>key.startsWith(site.id+'-'))?.label??'Circuit')+' / '+key.split('-').at(-1))+' · '+time!.toFixed(2)+' s</li>').join('')+'</ul>':'<p>Find a race flag to set a time.</p>');
    return;
  }
  if(panel==='emotes'){content.innerHTML='<p>Send a preset signal or change your robot’s pose.</p><div class="panel-row">'+emotes.map((signal,i)=>makeButton(signal,'signal-'+i)).join('')+'</div>';return;}
  if(panel==='choice'){content.innerHTML='<p>The house can share a network again, or each unit can go its own way. What will you choose?</p><div class="panel-row">'+makeButton('Reconnect the network','connect-choice',true)+makeButton('Let the units go free','free-choice')+'</div>';return;}
  if(panel==='ending'&&progress.ending){content.innerHTML='<p>'+safe(finales[progress.ending].text)+'</p><div class="panel-row">'+makeButton('Keep exploring','close',true)+makeButton('Main menu','title')+'</div>';return;}
  if(panel==='overwrite') content.innerHTML='<p>Starting again will replace the local solo checkpoint.</p><div class="panel-row">'+makeButton('Start new game','new-solo',true)+makeButton('Keep checkpoint','close')+'</div>';
}
function openPanel(name:string){
  if(!panel) beforePanel=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(name==='map') mapRegion=displayedRegions.indexOf(chapters[locationChapter(progress)].region);
  panel=name;
  input.clear();renderPanel();hide('overlay',false);
  el('close').focus();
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
function setRoom(active:Room,address:string,generation:number){
  room=active;
  roomCode=active.roomId;
  multiplayer=true;
  awaitedFrame=true;
  sessionStorage.setItem('lu:rejoin',JSON.stringify({token:active.reconnectionToken,address}));
  active.onMessage('expedition',(key:string)=>{
    if(typeof key==='string'&&/^[0-9a-f]{48}$/.test(key)) localStorage.setItem('lu:expedition:'+address,key);
  });
  active.onMessage('frame',(frame:Frame)=>{
    if(room!==active) return;
    const own=frame.players[active.sessionId];
    if(!own) return;
    const oldChapter=locationChapter(progress), oldEnding=progress.ending;
    progress=frame.progress;
    others=new Map(Object.entries(frame.players).filter(([id])=>id!==active.sessionId));
    worldTime=frame.time;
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
      Object.assign(player,own,pos,snap?{}:local);
      if(snap) physics.reconcile(player);
    }
    if(!oldEnding&&progress.ending) openPanel('ending');
    hud();
  });
  active.onMessage('notice',(message:{text:string})=>{if(room===active)notify(message.text);});
  active.onLeave(code=>{
    if(room!==active||generation!==rejoinGeneration) return;
    room=null;
    input.clear();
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
async function connect(kind:'host'|'join'|'resume-room'|'reconnect'){
  if(connecting||!ready)return;
  audioOn(prefs.volume);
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
  if(target.dataset.map!==undefined){mapRegion=Number(target.dataset.map);renderPanel();return;}
  const panelName=target.dataset.panel;
  if(panelName){audioOn(prefs.volume);cue('select');openPanel(panelName);return;}
  const name=target.dataset.action;
  if(!name)return;
  if(name==='play'){if(save)openPanel('overwrite');else start(newProgress());return;}
  if(name==='continue'&&save){start(save);return;}
  if(name==='new-solo'){start(newProgress());void persist();return;}
  if(name==='interact'){interact();return;}
  if(name==='close'){closePanel();return;}
  if(name==='title'){toTitle();return;}
  if(name==='save'){void persist(true).then(()=>text('pause-status',saveReadable?'Checkpoint saved.':saveStatus));return;}
  if(name==='reload'){
    void readSave().then(value=>value?start(value):text('pause-status','No checkpoint yet.')).catch(()=>text('pause-status','Could not read the checkpoint.'));
    return;
  }
  if(name==='copy'){
    if(navigator.clipboard) void navigator.clipboard.writeText(roomCode).then(()=>text('pause-status','Room code copied.')).catch(()=>text('pause-status','Room code: '+roomCode));
    else text('pause-status','Room code: '+roomCode);
    return;
  }
  if(name==='host'||name==='resume-room'||name==='reconnect'){void connect(name);return;}
  if(name==='travel'){closePanel();perform({id:String(surveyChapters[mapRegion]),kind:'travel'});return;}
  if(name==='ending'){openPanel('ending');return;}
  if(name==='connect-choice'||name==='free-choice'){closePanel();perform({id:'decision',kind:'choose',choice:name==='connect-choice'?'connect':'free'});return;}
  if(name.startsWith('signal-')){closePanel();perform({id:emotes[Number(name.slice(7))],kind:'emote'});}
});
el('panel-content').addEventListener('input',event=>{
  const target=event.target as HTMLInputElement|HTMLSelectElement;
  switch(target.dataset.pref) {
    case 'quality':applyPrefs('quality',Number(target.value));break;
    case 'volume':applyPrefs('volume',Number(target.value));break;
    case 'sensitivity':applyPrefs('sensitivity',Number(target.value));break;
    case 'color':applyPrefs('color',Number(target.value));break;
    case 'expression':applyPrefs('expression',Number(target.value));break;
    case 'leftHand':applyPrefs('leftHand',(target as HTMLInputElement).checked);break;
    case 'interact':applyPrefs('interact',target.value);break;
    case 'jump':applyPrefs('jump',target.value);break;
  }
});
el('overlay').addEventListener('click',event=>{if(event.target===el('overlay'))closePanel();});
el('overlay').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const elements=[...el('panel').querySelectorAll<HTMLElement>('button:not([disabled]):not([hidden]),input:not([hidden]),select,summary')];
  if(event.shiftKey&&document.activeElement===elements[0]){event.preventDefault();elements.at(-1)?.focus();}
  else if(!event.shiftKey&&document.activeElement===elements.at(-1)){event.preventDefault();elements[0]?.focus();}
});
function frame(now:number){
  requestAnimationFrame(frame);
  if(document.hidden){lastTime=now;return;}
  if(title&&lastTime&&now-lastTime<29)return;
  const dt=Math.min(.25,(now-(lastTime||now-16.6))/1000);
  lastTime=now;
  if(!ready)return;
  const playing=!title&&!panel;
  if(!title&&(playing||multiplayer)){
    const current:Drive=playing?input.read():neutral;
    if(multiplayer){
      netBudget+=dt;
      if(netBudget>.045||current.jump){room?.send('input',current);netBudget=0;}
    }
    frameBudget=Math.min(.23,frameBudget+dt);
    while(frameBudget>=fixedStep){
      if(!multiplayer||room){
        const wasGrounded=player.grounded;
        const result=physics.move(player,current,progress);
        if(current.jump&&wasGrounded&&!player.grounded) cue('jump');
        if(result&&!multiplayer)notify(result);
        if(!multiplayer){
          const completed=tickRace(progress,player,fixedStep);
          if(completed){notify(completed);if(!player.race)void persist();}
          worldTime+=fixedStep;
        }
        physics.step();
      }
      frameBudget-=fixedStep;
    }
  }
  if(!title) hud();
  view.render(dt,title?now/1000:worldTime,progress,player,others,input.radius,input.rotation,input.pitch,title);
}
async function boot(){
  document.body.classList.toggle('left-hand',prefs.leftHand);
  try {
    const results=await Promise.allSettled([loadRobot(),initPhysics(),readSave()]);
    if(results[0].status==='rejected')throw results[0].reason;
    if(results[1].status==='rejected')throw results[1].reason;
    if(results[2].status==='fulfilled')save=results[2].value;
    else {saveReadable=false;saveStatus='Local storage is unavailable.';}
    physics=new Physics();
    view=new View(el<HTMLCanvasElement>('world'),prefs.quality);
    ready=true;
    button('play').disabled=false;
    button('continue').disabled=!save;
    if(saveStatus) text('boot',saveStatus);else hide('boot',true);
    requestAnimationFrame(frame);
  } catch(error) {
    text('boot','Could not start the game. '+(error instanceof Error?error.message:'Reload to retry.'));
    console.error(error);
  }
}
void boot();
if(!android&&import.meta.env.PROD&&'serviceWorker' in navigator) window.addEventListener('load',()=>{void navigator.serviceWorker.register('/sw.js').catch(console.warn);});
