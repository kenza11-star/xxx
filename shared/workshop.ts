import { craftGrid, isItem, itemNames, quantity, readStock, setQuantity, spendItem } from './crafting.js';
import type { Item, StackedItem } from './crafting.js';
import { vehicleDocks } from './expansion.js';
import type { Point, Station } from './campaign.js';
import type { Action, Player, Progress } from './rules.js';

export const resources=['alloy','fiber','circuit'] as const;
export type Resource=typeof resources[number];
type Materials=Record<Resource,number>;
export const recipes={
  energy:{name:'Energy module',cost:{alloy:1,fiber:0,circuit:1},chapter:18,detail:'Raises battery capacity by 25.'},
  magnet:{name:'Magnet coil',cost:{alloy:1,fiber:0,circuit:1},chapter:13,detail:'Increases the reach of pull actions.'},
  scanner:{name:'Survey scanner',cost:{alloy:0,fiber:1,circuit:1},chapter:14,detail:'Reveals hidden station markers on the map.'},
  toolkit:{name:'Repair kit',cost:{alloy:1,fiber:1,circuit:0},chapter:13,detail:'Restores charge from the Workshop panel using one fiber.'},
  suspension:{name:'Suspension pack',cost:{alloy:2,fiber:1,circuit:0},chapter:15,detail:'Improves grip and steering on ground vehicles.'},
  airframe:{name:'Flight Coupler',cost:{alloy:1,fiber:0,circuit:1},chapter:19,detail:'Opens the Paperwing repair step.'},
} as const;
export type Gear=keyof typeof recipes;
export const modules={
  charger:{name:'Charger',detail:'Restores battery.',cost:{alloy:1,fiber:0,circuit:1}, size:[1.18,.82,.86]},
  storage:{name:'Storage crate',detail:'Stores or releases one alloy at a time.',cost:{alloy:1,fiber:1,circuit:0},size:[1.18,.75,.95]},
  repair:{name:'Repair table',detail:'Services batteries and upgrades with a nearby teammate discount.',cost:{alloy:2,fiber:1,circuit:0},size:[1.21,1,.89]},
  garage:{name:'Kart garage',detail:'Spawns a driveable service kart.',cost:{alloy:2,fiber:0,circuit:1},size:[1.29,.18,1.29]},
  bench:{name:'Workbench',detail:'Extends the area where recipes are available.',cost:{alloy:2,fiber:0,circuit:0},size:[1.26,.86,.94]},
  seat:{name:'Rest seat',detail:'Provides a resting place and a battery top-up.',cost:{alloy:0,fiber:1,circuit:0},size:[1.14,.55,.78]},
} as const;
export type Module=keyof typeof modules;
export interface Placement {kind:Module;col:number;row:number;turn:number;paid?:'panel'|'creative'}
export interface WorkshopSave {
  bag:Materials;
  gear:Gear[];
  pieces:Placement[];
  stored:number;
  expanded:boolean;
  access:'host'|'team';
  finish:number;
  paint:number;
  goals:number;
  football?:Football;
  stock?:Partial<Record<StackedItem,number>>;
  vault?:Partial<Record<Item,number>>;
  parking:Partial<Record<string,Point>>;
}
export const grid={x:-16,z:-11.4,step:1.66};
export function newWorkshop():WorkshopSave{
  return {bag:{alloy:2,fiber:1,circuit:2},gear:[],pieces:[],stored:0,expanded:false,access:'team',finish:0,paint:0,goals:0,parking:{}};
}
const count=(value:unknown,limit=99)=>Number.isInteger(value)?Math.max(0,Math.min(limit,Number(value))):0;
export function readWorkshop(value:unknown):WorkshopSave{
  if(!value||typeof value!=='object')return newWorkshop();
  const input=value as Partial<WorkshopSave>;
  const bag={alloy:count(input.bag?.alloy),fiber:count(input.bag?.fiber),circuit:count(input.bag?.circuit)};
  const gear=Array.isArray(input.gear)?[...new Set(input.gear.filter(g=>Object.hasOwn(recipes,g)))]:[];
  const expanded=input.expanded===true;
  const pieces:Placement[]=[];
  const width=expanded?4:3;
  if(Array.isArray(input.pieces))for(const p of input.pieces.slice(0,16)){
    if(!p||!Object.hasOwn(modules,p.kind)||!Number.isInteger(p.col)||!Number.isInteger(p.row)||
       p.col<0||p.row<0||p.col>=width||p.row>=width||pieces.some(piece=>piece.col===p.col&&piece.row===p.row))continue;
    pieces.push({kind:p.kind,col:p.col,row:p.row,turn:count(p.turn,3),...(p.paid==='panel'||p.paid==='creative'?{paid:p.paid}:{})});
  }
  const parking:WorkshopSave['parking']={};
  if(input.parking&&typeof input.parking==='object')for(const [id,position] of Object.entries(input.parking)){
    if(!(Object.hasOwn(vehicleDocks,id)||pieces.some(piece=>piece.kind==='garage'&&pieceId(piece)===id))||!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite))continue;
    if(Math.abs(position[0])>17.9||position[1]<0||position[1]>.8||position[2]<-14.5||position[2]>14.5)continue;
    parking[id]=[position[0],position[1],position[2]];
  }
  const stock=readStock(input.stock);
  const vault:WorkshopSave['vault']={};
  if(input.vault&&typeof input.vault==='object')for(const item of Object.keys(itemNames) as Item[]){
    const amount=count(input.vault[item],64);
    if(amount)vault[item]=amount;
  }
  return {bag,gear,pieces,parking,...(stock?{stock}:{}),...(Object.keys(vault).length?{vault}:{}),stored:count(input.stored,50),expanded,access:input.access==='host'?'host':'team',finish:count(input.finish,2),paint:count(input.paint,3),goals:count(input.goals,99)};
}
export const onGrid=(piece:Placement):Point=>[grid.x+piece.col*grid.step,0,grid.z+piece.row*grid.step];
export const pieceId=(piece:Placement)=>'base-'+piece.col+'-'+piece.row;
export const constructionChapter=(chapter:number)=>chapter===18||chapter===28;
export function baseStations(progress:Progress,chapter:number):Station[]{
  if(!constructionChapter(chapter))return [];
  return (progress.workshop?.pieces??[]).map(piece=>{
    const kind=piece.kind;
    const verb=kind==='charger'||kind==='seat'?'rest':kind==='repair'?'repair':kind==='garage'?'vehicle':'use';
    const [x,y,z]=onGrid(piece);
    return {id:pieceId(piece),label:modules[kind].name,p:kind==='garage'?[x,.19,z]:[x,y,z],verb};
  });
}
export function atBench(progress:Progress,actor:Player,chapter:number):boolean{
  const positions:Point[]=constructionChapter(chapter)?[[-12,0,-4.7],...(progress.workshop?.pieces.filter(p=>p.kind==='bench').map(onGrid)??[])]:chapter===19?[[10.4,0,4.2]]:chapter===20||chapter===29?[[10.4,0,4.2]]:[];
  return positions.some(([x,y,z])=>Math.hypot(actor.x-x,(actor.y-y)*1.6,actor.z-z)<2.75);
}
export function nearbyStorage(progress:Progress,actor:Player,chapter:number,id?:string){
  if(!constructionChapter(chapter)||actor.y>.75)return;
  return progress.workshop?.pieces.find(piece=>{
    if(piece.kind!=='storage'||id&&pieceId(piece)!==id)return false;
    const [x,,z]=onGrid(piece);
    return Math.hypot(actor.x-x,actor.z-z)<2.1;
  });
}
function pay(save:WorkshopSave,cost:Materials){
  if(resources.some(res=>save.bag[res]<cost[res]))return false;
  for(const res of resources)save.bag[res]-=cost[res];
  return true;
}
export function workshopAction(progress:Progress,actor:Player,members:readonly Player[],action:Action,chapter:number):string|undefined{
  const {kind,id,choice}=action;
  if(!['craft','process','place','remove','expand','access','store','withdraw','kit','finish','paint','craft-grid','use-item','stash','unstash'].includes(kind))return;
  const save=progress.workshop;
  if(!save||actor.vehicle)return 'Stop the vehicle to use equipment.';
  const lead=members.find(member=>member.online)===actor;
  if(kind==='access'){
    if(!lead)return 'Only the host can change workshop access.';
    if(choice!=='host'&&choice!=='team')return 'Choose valid workshop access.';
    save.access=choice;
    return 'Workshop access updated.';
  }
  if(kind==='paint'){
    if(!lead)return 'Only the host can change the garage livery.';
    const value=Number(choice);
    if(Number.isInteger(value)&&value>=0&&value<=3){
      save.paint=value;return 'Garage livery updated.';
    }
    return 'Choose a valid livery.';
  }
  if(kind==='finish'){
    const finish=Number(choice);
    if(!Number.isInteger(finish)||finish<0||finish>2||finish===1&&!save.gear.includes('scanner')||finish===2&&!save.gear.includes('airframe'))return 'That finish is still locked.';
    actor.finish=finish;
    if(members.length===1)save.finish=finish;
    return 'Robot finish updated.';
  }
  if(kind==='use-item'){
    if(id!=='e'&&id!=='r')return 'Choose an equipped consumable.';
    const maximum=100+10*progress.upgrades+(save.gear.includes('energy')?25:0);
    if(actor.battery>=maximum)return 'Battery is already full.';
    if(save.access==='host'&&!lead)return 'Only the host can spend shared materials.';
    if(!spendItem(save,id))return 'That item is unavailable.';
    actor.battery=Math.min(maximum,actor.battery+(id==='r'?60:35));
    actor.action='repair';actor.actionTime=1.1;
    return id==='r'?'Repair module restored charge.':'Energy cell restored charge.';
  }
  if(kind==='kit'){
    if(!save.gear.includes('toolkit')||!save.bag.fiber)return 'The repair kit needs one fiber.';
    if(actor.battery>=100+10*progress.upgrades+(save.gear.includes('energy')?25:0))return 'Battery is already full.';
    save.bag.fiber--;
    actor.battery=Math.min(100+10*progress.upgrades+(save.gear.includes('energy')?25:0),actor.battery+45);
    actor.action='repair';actor.actionTime=1.1;
    return 'Repair kit restored 45 charge.';
  }
  if(save.access==='host'&&!lead)return 'Only the host can spend shared materials.';
  const creative=progress.field?.mode==='creative';
  if(kind==='craft-grid'){
    const size=id==='one-2'||id==='max-2'?2:id==='one-3'||id==='max-3'?3:0;
    if(!size||typeof choice!=='string')return 'Choose a valid crafting grid.';
    return craftGrid(save,size,choice,id.startsWith('max'),atBench(progress,actor,chapter),progress.chapter,creative);
  }
  if(kind==='stash'||kind==='unstash'){
    if(!nearbyStorage(progress,actor,chapter,id))return 'Move next to the storage crate.';
    const [item,amount]=String(choice??'').split(',');
    if(!isItem(item)||!/^([1-9]|[1-5]\d|6[0-4])$/.test(amount??''))return 'Choose an item and quantity.';
    const total=Number(amount),cap=['a','f','c'].includes(item)?99:64;
    const stored=save.vault?.[item]??0,carried=quantity(save,item),deposit=kind==='stash';
    if(deposit&&(carried<total||stored+total>64)||!deposit&&(stored<total||carried+total>cap))return 'Not enough space or items for the transfer.';
    (save.vault??={})[item]=stored+(deposit?total:-total);
    setQuantity(save,item,carried+(deposit?-total:total));
    return (deposit?'Stored · ':'Withdrew · ')+total+' × '+itemNames[item];
  }
  if(kind==='store'||kind==='withdraw'){
    const nearby=constructionChapter(chapter)&&save.pieces.some(piece=>{
      if(piece.kind!=='storage'||pieceId(piece)!==id)return false;
      const [x,,z]=onGrid(piece);
      return Math.hypot(actor.x-x,actor.z-z)<2.1&&actor.y<.75;
    });
    if(!nearby)return 'Move next to the storage crate.';
    if(kind==='store'&&save.bag.alloy>0&&save.stored<50){save.bag.alloy--;save.stored++;return 'Alloy stored.';}
    if(kind==='withdraw'&&save.stored>0){save.stored--;save.bag.alloy=Math.min(99,save.bag.alloy+1);return 'Alloy withdrawn.';}
    return 'There is no alloy available for that transfer.';
  }
  if(!atBench(progress,actor,chapter))return 'Move closer to a workbench.';
  if(kind==='process'){
    if(progress.scrap<2)return 'Processing needs two scrap.';
    progress.scrap-=2;
    save.bag.alloy=Math.min(99,save.bag.alloy+2);
    save.bag.circuit=Math.min(99,save.bag.circuit+1);
    return 'Processed two alloy and one circuit.';
  }
  if(kind==='craft'){
    if(progress.chapter>=20||progress.field)return 'Build this recipe in the crafting grid.';
    if(!Object.hasOwn(recipes,id))return 'Unknown recipe.';
    const key=id as Gear,item=recipes[key];
    if(progress.chapter<item.chapter)return 'That recipe is not unlocked yet.';
    if(save.gear.includes(key))return 'Already crafted.';
    if(!pay(save,item.cost))return 'Not enough materials.';
    save.gear.push(key);
    return 'Crafted · '+item.name;
  }
  if(!constructionChapter(chapter))return 'Construction is available on the kitchen rail grid.';
  if(kind==='expand'){
    if(save.expanded)return 'Grid is already expanded.';
    if(!creative&&!pay(save,{alloy:2,fiber:1,circuit:0}))return 'Expansion needs 2 alloy and 1 fiber.';
    save.expanded=true;
    return 'Expanded the base to four by four tiles.';
  }
  if(!/^\d,\d,\d$/.test(choice??''))return 'Choose a valid grid tile and rotation.';
  const [col,row,turn]=choice!.split(',').map(Number),width=save.expanded?4:3;
  if(col>=width||row>=width||turn>3)return 'Placement is outside the unlocked grid.';
  const existing=save.pieces.findIndex(piece=>piece.col===col&&piece.row===row);
  if(kind==='remove'){
    if(existing<0)return 'There is no module on that tile.';
    if(members.some(player=>player.ride?.id===pieceId(save.pieces[existing])))return 'That garage is in use.';
    const oldPiece=save.pieces[existing];
    if(oldPiece.kind==='storage'&&!save.pieces.some((piece,index)=>index!==existing&&piece.kind==='storage')&&
      (save.stored||Object.values(save.vault??{}).some(amount=>amount>0)))return 'Empty the storage before reclaiming this crate.';
    const [removed]=save.pieces.splice(existing,1);
    delete save.parking[pieceId(removed)];
    if(!removed.paid)for(const resource of resources)save.bag[resource]=Math.min(99,save.bag[resource]+modules[removed.kind].cost[resource]);
    return 'Module reclaimed.';
  }
  if(existing>=0)return 'This tile is occupied.';
  if(!Object.hasOwn(modules,id))return 'Unknown module.';
  const piece:Placement={col,row,turn,kind:id as Module},[x,,z]=onGrid(piece);
  if(members.some(player=>player.online&&Math.hypot(player.x-x,player.z-z)<1.32))return 'Clear the tile before building.';
  if(creative)piece.paid='creative';
  else if(spendItem(save,'p'))piece.paid='panel';
  else if(!pay(save,modules[piece.kind].cost))return 'Not enough materials.';
  save.pieces.push(piece);
  return 'Built · '+modules[piece.kind].name;
}

export interface Football { x:number; z:number; vx:number; vz:number; left:number; right:number; remaining:number }
export const newMatch=():Football=>({x:5.6,z:9.5,vx:0,vz:0,left:0,right:0,remaining:60});
export function tickFootball(progress:Progress,players:readonly Player[],dt:number) {
  const save=progress.workshop,match=save?.football;
  if(!save||!match||match.remaining<=0)return false;
  match.remaining=Math.max(0,match.remaining-dt);
  const decay=Math.exp(-1.4*dt);
  match.vx*=decay;match.vz*=decay;
  match.x+=match.vx*dt;match.z+=match.vz*dt;
  for(const p of players){
    if(!p.online||p.vehicle||p.y>.52)continue;
    const x=match.x-p.x,z=match.z-p.z,near=Math.hypot(x,z);
    if(near>.02&&near<.53){
      const nudge=.53-near;
      match.x+=x/near*nudge;match.z+=z/near*nudge;
    }
  }
  if(match.x<2.2||match.x>9){
    if(Math.abs(match.z-9.5)<.71){
      if(match.x<2.2)match.right++;else match.left++;
      match.x=5.6;match.z=9.5;match.vx=0;match.vz=0;
    }else{
      match.x=Math.min(9,Math.max(2.2,match.x));match.vx*=-.65;
    }
  }
  if(match.z<7.8||match.z>11.2){match.z=Math.min(11.2,Math.max(7.8,match.z));match.vz*=-.72;}
  if(match.remaining===0){save.goals=Math.max(save.goals,match.left+match.right);return true;}
  return false;
}
