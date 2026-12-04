import { chapters } from '../shared/campaign.js';
import { loadProgress, newProgress } from '../shared/rules.js';
import type { Progress } from '../shared/rules.js';
import { freeDistricts, readField } from '../shared/world-mode.js';
import type { Difficulty, WorldMode } from '../shared/world-mode.js';

declare global {interface Window {LittleUnitsFiles?:{exportWorld(name:string,json:string):void}}}
export interface World {
  id:string;
  name:string;
  created:number;
  played:number;
  seconds:number;
  progress:Progress;
  thumbnail?:string;
  survey?:Record<number,number[]>;
}
export const worldKey=(id:string)=>'world:'+id;
export const worldName=(name:string)=>name.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,48);
const uniqueId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
export function makeWorld(name:string,mode:WorldMode,difficulty:Difficulty,region:number,inventory:string):World{
  const field=readField({mode,difficulty});
  if(!field)throw new Error('Choose a valid mode and difficulty.');
  const progress=newProgress(mode==='story'?4:3);
  progress.field=field;
  if(mode!=='story'){
    progress.chapter=freeDistricts[region]??19;
    progress.activated=['lab-fuse','craft-airframe'];
  }
  if(mode==='exploration'&&progress.workshop)progress.workshop.gear.push('scanner');
  if(inventory==='supplies'||mode==='creative'){
    const count=mode==='creative'?99:10;
    progress.scrap=count;
    if(progress.workshop)progress.workshop.bag={alloy:count,fiber:count,circuit:count};
  }
  return {id:uniqueId(),name:worldName(name)||'Workshop expedition',created:Date.now(),played:0,seconds:0,progress};
}
export function readWorld(value:unknown):World|null{
  if(!value||typeof value!=='object')return null;
  const raw=value as Partial<World>;
  if(typeof raw.id!=='string'||!/^[a-f0-9]{32}$/.test(raw.id)||typeof raw.name!=='string'||!worldName(raw.name)||
     !raw.progress||typeof raw.progress!=='object'||!Number.isInteger(raw.progress.chapter)||!chapters[raw.progress.chapter])return null;
  const time=(n:unknown,cap:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(cap,Math.floor(n))):0;
  const progress=loadProgress(raw.progress);
  const survey:Record<number,number[]>={};
  for(let chapter=0;chapter<chapters.length;chapter++){
    const cells=raw.survey?.[chapter];
    if(Array.isArray(cells))survey[chapter]=[...new Set(cells.filter((i:number)=>Number.isInteger(i)&&i>=0&&i<120))].slice(0,120);
  }
  return {id:raw.id,name:worldName(raw.name),created:time(raw.created,Date.now()),played:time(raw.played,Date.now()),
    seconds:time(raw.seconds,3e8),progress,survey,
    thumbnail:typeof raw.thumbnail==='string'&&raw.thumbnail.length<120000&&/^data:image\/(webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(raw.thumbnail)?raw.thumbnail:undefined};
}
export function importWorld(file:string):World{
  if(file.length>512_000)throw new Error('Save file is too large.');
  const data=JSON.parse(file) as {format?:unknown;world?:unknown};
  const world=data?.format==='little-units-world-v1'?readWorld(data.world):null;
  if(!world)throw new Error('This file is not a valid Little Units world.');
  return {...world,id:uniqueId()};
}
export function copyWorld(world:World):World{
  return {...structuredClone(world),id:uniqueId(),name:worldName(world.name.slice(0,41)+' (copy)'),created:Date.now(),played:0};
}
