import { gridRecipes, isItem, isRecipeUnlocked, itemNames, matchRecipe, quantity, recipeGrid, recipeSize } from '../shared/crafting.js';
import type { Item } from '../shared/crafting.js';
import type { WorkshopSave } from '../shared/workshop.js';
import { escapeHtml } from './game-ui.js';

export const itemImage=(id:Item)=>'<img alt="" draggable="false" class="item-image" src="/assets/items/'+id+'.webp">';

export class CraftUi{
  size=2;
  selected:Item|undefined;
  layout='....';
  book=false;
  stacks=[0,0,0,0];
  stackLimit=1;
  get encoded(){return this.layout+':'+this.stacks.join(',');}
  reset(size=2){this.size=size;this.layout='.'.repeat(size*size);this.stacks=Array(size*size).fill(0);this.selected=undefined;}
  place(index:number,item=this.selected,amount=this.stackLimit){
    if(!Number.isInteger(index)||index<0||index>=this.layout.length)return;
    this.layout=this.layout.slice(0,index)+(item??'.')+this.layout.slice(index+1);
    this.stacks[index]=item?amount:0;
  }
  choose(id:string){
    const recipe=gridRecipes.find(entry=>entry.id===id);
    if(recipe){
      this.layout=recipeGrid(recipe,this.size);
      this.stacks=[...this.layout].map(item=>item==='.'?0:1);
    }
  }
  fill(save:WorkshopSave,creative:boolean){
    for(let i=0;i<this.layout.length;i++){
      const item=this.layout[i];
      if(isItem(item))this.stacks[i]=creative?64:Math.max(1,Math.min(64,Math.floor(quantity(save,item)/[...this.layout].filter(value=>value===item).length)));
    }
  }
  render(save:WorkshopSave,bench:boolean,chapter:number,status:string,creative:boolean,tr:(s:string)=>string,storage=''){
    if(this.size===3&&!bench)this.reset();
    const escape=(value:string)=>escapeHtml(tr(value));
    const output=matchRecipe(this.layout,this.size);
    const ready=output&&isRecipeUnlocked(chapter,output,creative)&&(!output.gear||!save.gear.includes(output.gear));
    const items=Object.entries(itemNames).map(([id,name])=> {
      const count=quantity(save,id as Item);
      const assigned=this.stacks.reduce((sum,count,i)=>sum+(this.layout[i]===id?count:0),0);
      return '<button class="item-slot" type="button" data-ingredient="'+id+'" aria-pressed="'+(this.selected===id)+'" draggable="true" '+(!count&&!creative?'disabled':'')+'>'+itemImage(id as Item)+'<strong>'+escape(name)+'</strong><small>'+Math.max(0,count-assigned)+' / '+count+'</small></button>';
    }).join('');
    const cells=[...this.layout].map((item,i)=>'<button class="grid-cell" data-craft-cell="'+i+'" aria-label="'+escape('Cell')+' '+(i+1)+(isItem(item)?' · '+escape(itemNames[item]):'')+'">'+(isItem(item)?itemImage(item)+'<small>'+this.stacks[i]+'</small>':'')+'</button>').join('');
    const book=this.book?'<section class="recipe-book">'+gridRecipes.map(recipe=>{
      const available=(!recipe.bench||bench)&&isRecipeUnlocked(chapter,recipe,creative);
      const sizes=Math.max(2,recipeSize(recipe),recipe.bench?3:2);
      const grid=[...recipeGrid(recipe,sizes)].map(id=>isItem(id)?itemImage(id):'<i aria-hidden="true"></i>').join('');
      return '<button data-recipe="'+recipe.id+'" data-grid-size="'+sizes+'" '+(available?'':'disabled')+'><span>'+escape(recipe.name)+'</span><span class="blueprint" style="--grid:'+sizes+'">'+grid+'</span></button>';
    }).join('')+'</section>':'';
    const stash=storage?'<section class="craft-storage"><h3>Shared storage</h3><p>'+(this.selected?escape(itemNames[this.selected])+' · '+(save.vault?.[this.selected]??0):'Select a material stack above.')+'</p>'+
      '<div class="panel-row"><button data-craft-storage="stash" data-crate="'+storage+'"'+(!this.selected?' disabled':'')+'>Store split</button><button data-craft-storage="unstash" data-crate="'+storage+'"'+(!this.selected?' disabled':'')+'>Withdraw split</button></div></section>':'';
    return '<nav class="screen-tabs"><button data-craft-action="personal" aria-pressed="'+(this.size===2)+'">Personal 2×2</button><button data-craft-action="bench" aria-pressed="'+(this.size===3)+'"'+(bench?'':' disabled')+'>Workbench 3×3</button><button data-craft-action="book" aria-pressed="'+this.book+'">Blueprints</button><button data-panel="workshop">Workshop</button></nav>'+
      '<div class="fabrication"><section><h3>Materials</h3><div class="ingredient-bank">'+items+'</div><label class="split-field">Stack split<input id="craft-split" type="text" maxlength="2" inputmode="numeric" value="'+this.stackLimit+'"></label></section>'+
      '<section class="fabricator"><h3>Assembly</h3><div class="recipe-grid" style="--grid:'+this.size+'">'+cells+'</div><div class="panel-row"><button data-craft-action="fill">Fill stacks</button><button data-craft-action="clear">Clear</button></div></section>'+
      '<section class="fabrication-result"><h3>Output</h3><div class="craft-output" data-ready="'+!!ready+'">'+(ready&&output.item?itemImage(output.item):'<i class="output-empty" aria-hidden="true"></i>')+
      '<strong>'+escape(ready?output.name:'Arrange ingredients')+'</strong><span>'+escape(ready?output.gear?'Equip on craft':String(output.output??1)+' per batch':'Match a blueprint')+'</span></div>'+
      '<div class="panel-row"><button class="primary" data-craft-action="one"'+(ready?'':' disabled')+'>Craft one</button><button data-craft-action="max"'+(ready?'':' disabled')+'>Craft maximum</button></div>'+
      '<p id="workshop-status" class="form-status" role="status">'+escape(status||'Tap a stack and place one ingredient in each cell, or drag it onto the grid.')+'</p></section></div>'+stash+book;

  }
}
