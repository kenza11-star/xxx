import type { Gear, Resource, WorkshopSave } from './workshop.js';

export const itemNames={
  a:'Alloy',f:'Fiber',c:'Circuit',w:'Copper wire',g:'Mechanical gear',b:'Logic board',e:'Energy cell',
  r:'Repair module',p:'Panel kit',
} as const;
export type Item=keyof typeof itemNames;
export type StackedItem=Exclude<Item,'a'|'f'|'c'>;
export const isItem=(id:string):id is Item=>Object.hasOwn(itemNames,id);
const material:Partial<Record<Item,Resource>>={a:'alloy',f:'fiber',c:'circuit'};
export const quantity=(save:WorkshopSave,item:Item)=>material[item]?save.bag[material[item]!]:save.stock?.[item as StackedItem]??0;
export function setQuantity(save:WorkshopSave,item:Item,count:number){
  const key=material[item];
  if(key)save.bag[key]=count;
  else (save.stock??={})[item as StackedItem]=count;
}
type Recipe={id:string;name:string;shape:string[];bench?:true;mirror?:true;loose?:true;item?:StackedItem;gear?:Gear;output?:number;chapter?:number};
export const gridRecipes:readonly Recipe[]=[
  {id:'wire',name:'Copper wire',shape:['af'],item:'w',output:2,loose:true},
  {id:'gear',name:'Mechanical gear',shape:['aa','a.'],item:'g',mirror:true},
  {id:'cell',name:'Energy cell',shape:['wa','fc'],item:'e',mirror:true},
  {id:'board',name:'Logic board',shape:['wcw','faf'],item:'b',bench:true},
  {id:'repair',name:'Repair module',shape:['fg','w.'],item:'r',mirror:true},
  {id:'panel',name:'Panel kit',shape:['aa','ff'],item:'p',bench:true},
  {id:'energy',name:'Battery module',shape:['.e.','wbw','.a.'],gear:'energy',bench:true,chapter:24},
  {id:'magnet',name:'Magnet tool',shape:['wa.','bg.','.a.'],gear:'magnet',mirror:true,bench:true},
  {id:'scanner',name:'Survey scanner',shape:['.c.','wbf','...'],gear:'scanner',mirror:true,bench:true,chapter:24},
  {id:'toolkit',name:'Repair kit',shape:['r.','ba'],gear:'toolkit',bench:true},
  {id:'suspension',name:'Suspension pack',shape:['gag','fff'],gear:'suspension',bench:true},
  {id:'airframe',name:'Flight coupler',shape:['a.a','gbg','.w.'],gear:'airframe',bench:true,chapter:28},
];

export function recipeSize(recipe:Recipe):number{
  return Math.max(recipe.shape.length,...recipe.shape.map(row=>row.length));
}
function normalize(grid:string,size:number):string{
  const filled=[...grid].map((item,index)=>item==='.'?null:[index%size,Math.floor(index/size)]).filter((v):v is number[]=>!!v);
  if(!filled.length)return '';
  const xmin=Math.min(...filled.map(([x])=>x)),xmax=Math.max(...filled.map(([x])=>x)),ymin=Math.min(...filled.map(([,y])=>y)),ymax=Math.max(...filled.map(([,y])=>y));
  const lines:string[]=[];
  for(let y=ymin;y<=ymax;y++)lines.push(grid.slice(y*size+xmin,y*size+xmax+1));
  return lines.join('/');
}
const encoded=(recipe:Recipe)=>recipe.shape.map(row=>row.padEnd(3,'.')).join('').padEnd(9,'.');
export function matchRecipe(grid:string,size:number):Recipe|undefined{
  if((size!==2&&size!==3)||grid.length!==size*size||[...grid].some(item=>item!=='.'&&!isItem(item)))return;
  const form=normalize(grid,size),unordered=[...grid.replaceAll('.','')].sort().join('');
  return gridRecipes.find(recipe=>{
    if(recipe.bench&&size!==3)return false;
    const pattern=normalize(encoded(recipe),3);
    if(recipe.loose)return [...pattern.replace(/[./]/g,'')].sort().join('')===unordered;
    return form===pattern||recipe.mirror&&form===pattern.split('/').map(row=>[...row].reverse().join('')).join('/');
  });
}
export function recipeGrid(recipe:Recipe,size:number):string{
  return recipe.shape.map(row=>row.slice(0,size).padEnd(size,'.')).slice(0,size).join('').padEnd(size*size,'.');
}
export function isRecipeUnlocked(chapter:number,recipe:Recipe,creative=false){
  return creative||chapter<20||!recipe.chapter||chapter>=recipe.chapter;
}
export function readStock(value:unknown):Partial<Record<StackedItem,number>>|undefined{
  if(!value||typeof value!=='object')return;
  const stock:Partial<Record<StackedItem,number>>={};
  for(const item of Object.keys(itemNames) as Item[]){
    if(material[item])continue;
    const count=(value as Record<string,unknown>)[item];
    if(typeof count==='number'&&Number.isInteger(count)&&count>0)stock[item as StackedItem]=Math.min(count,64);
  }
  return Object.keys(stock).length?stock:undefined;
}
export function spendItem(save:WorkshopSave,item:StackedItem){
  const count=quantity(save,item);
  if(count<1)return false;
  setQuantity(save,item,count-1);return true;
}
export function craftGrid(save:WorkshopSave,size:number,encodedGrid:string,max:boolean,bench:boolean,chapter:number,creative=false):string{
  if(encodedGrid.length>48)return 'Invalid crafting grid.';
  const [grid,stackSpec,...rest]=encodedGrid.split(':');
  if(rest.length||stackSpec&&!/^\d{1,2}(,\d{1,2})*$/.test(stackSpec))return 'Invalid crafting stacks.';
  const stack=stackSpec?.split(',').map(Number);
  if(stack&&(stack.length!==grid.length||stack.some((count,i)=>count>(grid[i]==='.'?0:64)||grid[i]!=='.'&&!count)))return 'Invalid crafting stacks.';
  if(size===3&&!bench)return 'Move closer to a workbench.';
  const recipe=matchRecipe(grid,size);
  if(!recipe||!isRecipeUnlocked(chapter,recipe,creative))return 'No unlocked blueprint matches this grid.';
  if(recipe.gear&&save.gear.includes(recipe.gear))return 'Already equipped.';
  const needed=new Map<Item,number>();
  for(const item of grid)if(isItem(item))needed.set(item,(needed.get(item)??0)+1);
  const output=recipe.output??1;
  const capacity=recipe.item?Math.floor((64-quantity(save,recipe.item))/output):1;
  const stock=creative?64:Math.min(...[...needed].map(([item,count])=>Math.floor(quantity(save,item)/count)));
  const allocated=stack?Math.min(...stack.filter((_,i)=>grid[i]!=='.')):64;
  const batches=Math.min(stock,capacity,allocated,max?64:1);
  if(batches<=0)return capacity<1?'Inventory stack is full.':'Not enough ingredients.';
  if(!creative)for(const [item,count] of needed)setQuantity(save,item,quantity(save,item)-count*batches);
  if(recipe.item)setQuantity(save,recipe.item,quantity(save,recipe.item)+batches*output);
  if(recipe.gear)save.gear.push(recipe.gear);
  return 'Crafted · '+(recipe.item?String(batches*output)+' × ':'')+recipe.name;
}
