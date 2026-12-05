import type { Gear } from '../shared/workshop.js';
import { factoryStyle, readStyle } from '../shared/appearance.js';
import type { ChassisStyle } from '../shared/appearance.js';
import { colors, expressions } from '../shared/campaign.js';
import { escapeHtml, picker } from './game-ui.js';

export type Paint=ChassisStyle&{color:number;expression:number};
export const factoryPaint:Paint={...factoryStyle,color:0,expression:0};
const clampIndex=(value:unknown,max:number)=>typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=max?value:0;
export function readPaint(raw:unknown):Paint{
  const data=(raw&&typeof raw==='object'?raw:{}) as Partial<Paint>;
  return {...readStyle(data),color:clampIndex(data.color,3),expression:clampIndex(data.expression,8)};
}
const readPresets=():Array<Paint|null>=>{
  try{
    const saved=JSON.parse(localStorage.getItem('lu:chassis-presets')??'[]') as unknown[];
    return [0,1,2].map(index=>saved[index]?readPaint(saved[index]):null);
  }catch{return [null,null,null];}
};
export function studioMarkup(paint:Paint,t:(value:string)=>string,gear:readonly Gear[]=[]){
  const selected=readPresets();
  const label=(s:string)=>escapeHtml(t(s));
  const segments=(key:keyof Paint,heading:string,options:string[],swatches?:string[])=>'<section class="studio-choice"><h3>'+label(heading)+'</h3><div class="studio-segments">'+
    options.map((name,i)=>'<button data-paint="'+key+'" data-tone="'+i+'" aria-pressed="'+(paint[key]===i)+'">'+(swatches?'<i style="--swatch:'+swatches[i]+'" aria-hidden="true"></i>':'')+label(name)+'</button>').join('')+'</div></section>';
  return '<div class="studio-layout"><section class="studio-framing"><div id="studio-orbit" aria-label="'+label('Orbit robot preview')+'" tabindex="0"></div>'+
    '<div class="studio-camera"><button data-action="studio-turn" aria-label="'+label('Rotate robot')+'">↻</button><button data-action="studio-near" aria-label="'+label('Zoom in')+'">+</button><button data-action="studio-far" aria-label="'+label('Zoom out')+'">−</button></div></section>'+
    '<div class="studio-console">'+segments('shell','Shell',['Graphite','Cinder','Field green','Ash'],['#272b30','#73514a','#495b4f','#8d8d8b'])+
    segments('coating','Surface',['Original','Satin','Matte'])+segments('color','Eye color',[...colors],['#eafaff','#ffc984','#9bffd0','#e4caff'])+
    picker('Expression','studio-expression',expressions.map((name,i)=>[i,name]),paint.expression)+
    segments('badge','Accessory',['None','Amber marker','Scout marker'])+
    '<section class="studio-choice"><h3>'+label('Saved presets')+'</h3><div class="studio-segments">'+selected.map((preset,index)=>'<div><button data-preset-load="'+index+'"'+(preset?'':' disabled')+'>'+label('Load')+' '+(index+1)+'</button><button data-preset-save="'+index+'">'+label('Save')+' '+(index+1)+'</button></div>').join('')+'</div></section>'+
    (gear.includes('scanner')||gear.includes('airframe')?'<div class="studio-segments"><button data-v3="finish" data-id="0">'+label('Original finish')+'</button>'+
      (gear.includes('scanner')?'<button data-v3="finish" data-id="1">'+label('Patina')+'</button>':'')+
      (gear.includes('airframe')?'<button data-v3="finish" data-id="2">'+label('Copper finish')+'</button>':'')+'</div>':'')+
    '<p id="studio-status" role="status"></p><div class="panel-row"><button data-action="studio-reset">'+label('Reset')+'</button><button data-action="studio-apply" class="primary">'+label('Apply')+'</button></div></div></div>';
}
export function preset(index:number,paint?:Paint){
  const saves=readPresets();
  if(paint){saves[index]={...paint};localStorage.setItem('lu:chassis-presets',JSON.stringify(saves));}
  return saves[index];
}
