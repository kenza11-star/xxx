import { readWorld, worldKey } from './worlds.js';
import type { World } from './worlds.js';
import type { FrameLimit } from './frame-rate.js';
import { loadProgress } from '../shared/rules.js';
import type { Progress } from '../shared/rules.js';

export interface Prefs {
  quality:number;
  resolution:number;
  texture:'auto'|'standard'|'high';
  antialias:boolean;
  shadows:boolean;
  reflections:boolean;
  vegetation:boolean;
  particles:boolean;
  post:boolean;
  deadzone:number;
  stickSize:number;
  actionSize:number;
  stickLift:number;
  actionLift:number;
  controlsInset:number;
  jumpLeft:boolean;
  controlOpacity:number;
  haptics:boolean;
  minimap:boolean;
  rotateMap:boolean;
  tutorials:boolean;
  fps:FrameLimit;
  language:'id'|'en';
  sensitivity:number;
  volume:number;
  music:number;
  effects:number;
  ambience:number;
  subtitles:boolean;
  largeText:boolean;
  reducedMotion:boolean;
  leftHand:boolean;
  color:number;
  expression:number;
  interact:string;
  jump:string;
}
export const defaults:Prefs={
  resolution:1,texture:'auto',antialias:false,shadows:true,reflections:true,vegetation:true,particles:true,post:true,
  deadzone:.11,stickSize:1,actionSize:1,stickLift:0,actionLift:0,controlsInset:0,jumpLeft:false,controlOpacity:1,haptics:false,minimap:false,rotateMap:false,tutorials:true,
  fps:30,language:import.meta.env.MODE==='android'||navigator.language.startsWith('id')?'id':'en',
  music:.5,effects:.85,ambience:.55,subtitles:true,largeText:false,reducedMotion:false,
  quality:matchMedia('(pointer:coarse)').matches?0:1,sensitivity:1,volume:.55,leftHand:false,color:0,expression:0,interact:'KeyE',jump:'Space',
};
export function prefsRead():Prefs {
  try {
    const raw=JSON.parse(localStorage.getItem('lu:prefs')??'{}') as Partial<Prefs>;
    const n=(a:unknown,b:number,min:number,max:number)=>typeof a==='number'&&Number.isFinite(a)?Math.min(max,Math.max(min,a)):b;
    return {...defaults,resolution:n(raw.resolution,1,.5,1.25),texture:raw.texture==='standard'||raw.texture==='high'?raw.texture:'auto',antialias:raw.antialias===true,deadzone:n(raw.deadzone,.11,0,.32),stickSize:n(raw.stickSize,1,.75,1.25),
      actionSize:n(raw.actionSize,1,.75,1.25),stickLift:n(raw.stickLift,0,0,.7),actionLift:n(raw.actionLift,0,0,.55),controlsInset:n(raw.controlsInset,0,0,.65),jumpLeft:raw.jumpLeft===true,controlOpacity:n(raw.controlOpacity,1,.35,1),
      shadows:raw.shadows!==false,reflections:raw.reflections!==false,vegetation:raw.vegetation!==false,particles:raw.particles!==false,post:raw.post!==false,
      haptics:raw.haptics===true,minimap:raw.minimap===true,rotateMap:raw.rotateMap===true,tutorials:raw.tutorials!==false,
      fps:raw.fps===0||raw.fps===60?raw.fps:30,language:raw.language==='id'||raw.language==='en'?raw.language:defaults.language,quality:Math.round(n(raw.quality,defaults.quality,0,3)),sensitivity:n(raw.sensitivity,1,.35,2.2),
      volume:n(raw.volume,.55,0,1),music:n(raw.music,.5,0,1),effects:n(raw.effects,.85,0,1),ambience:n(raw.ambience,.55,0,1),subtitles:raw.subtitles!==false,largeText:raw.largeText===true,reducedMotion:raw.reducedMotion===true,leftHand:raw.leftHand===true,color:Math.round(n(raw.color,0,0,3)),
      expression:Math.round(n(raw.expression,0,0,8)),interact:['KeyE','KeyF','Enter'].includes(raw.interact??'')?raw.interact!:'KeyE',
      jump:['Space','KeyQ','KeyX'].includes(raw.jump??'')?raw.jump!:'Space'};
  } catch { return {...defaults}; }
}
let database:Promise<IDBDatabase>|undefined;
function openDB() {
  database??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('little-units',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('campaign');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  return database;
}
export const soloSlots=['solo','solo-2','solo-3'] as const;
export type SoloSlot=typeof soloSlots[number];
export type NearbySaveSlot='nearby'|'nearby-mechanical'|`nearby-free-${number}`;
export async function readSave(slot:SoloSlot|NearbySaveSlot='solo') {
  const db=await openDB();
  return new Promise<Progress|null>((resolve,reject)=>{
    const request=db.transaction('campaign').objectStore('campaign').get(slot);
    request.onsuccess=()=>resolve(request.result?loadProgress(request.result):null);
    request.onerror=()=>reject(request.error);
  });
}
export async function writeSave(progress:Progress,slot:SoloSlot|NearbySaveSlot='solo') {
  const data=structuredClone(progress);
  const db=await openDB();
  return new Promise<void>((resolve,reject)=>{
    const transaction=db.transaction('campaign','readwrite');
    transaction.objectStore('campaign').put(data,slot);
    transaction.oncomplete=()=>resolve();
    transaction.onerror=()=>reject(transaction.error);
    transaction.onabort=()=>reject(transaction.error);
  });
}

export async function readWorlds():Promise<World[]>{
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const request=db.transaction('campaign').objectStore('campaign').getAll(IDBKeyRange.bound('world:','world;'));
    request.onsuccess=()=>resolve(request.result.map(readWorld).filter((world):world is World=>!!world));
    request.onerror=()=>reject(request.error);
  });
}
export async function writeWorld(world:World):Promise<void>{
  const snapshot=structuredClone(world),db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('campaign','readwrite');
    tx.objectStore('campaign').put(snapshot,worldKey(snapshot.id));
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
  });
}
export async function deleteWorld(id:string):Promise<void>{
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('campaign','readwrite');
    tx.objectStore('campaign').delete(worldKey(id));
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
  });
}
