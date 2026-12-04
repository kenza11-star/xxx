export const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]!);

type Option=readonly [string|number,string];
export function picker(label:string,name:string,options:readonly Option[],current:string|number,attributes=''){
  const e=escapeHtml,active=options.find(([key])=>String(key)===String(current));
  return '<div class="field game-picker"><span id="'+name+'-label">'+e(label)+'</span>'+
    '<input type="hidden" id="'+name+'" '+attributes+' value="'+e(String(current))+'">'+
    '<button type="button" class="picker-trigger" aria-labelledby="'+name+'-label '+name+'-value" aria-haspopup="listbox" aria-controls="'+name+'-options" aria-expanded="false"><span id="'+name+'-value">'+e(active?.[1]??'Choose')+'</span><i aria-hidden="true"></i></button>'+
    '<div class="picker-options" id="'+name+'-options" role="listbox" aria-labelledby="'+name+'-label" hidden>'+
    options.map(([key,text])=>'<button type="button" role="option" aria-selected="'+(String(key)===String(current))+'" data-option="'+e(String(key))+'">'+e(text)+'</button>').join('')+'</div></div>';
}
export function slider(label:string,key:string,value:number,min:number,max:number,step:number){
  return '<label class="field range-field">'+escapeHtml(label)+'<input type="range" aria-label="'+escapeHtml(label)+'" data-pref="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><output>'+Math.round(value*100)+'</output></label>';
}
export function toggle(label:string,key:string,on:boolean){
  return '<button type="button" role="switch" aria-checked="'+on+'" data-toggle="'+key+'" class="game-switch"><span>'+escapeHtml(label)+'</span><i aria-hidden="true"></i></button>';
}

function closePicker(picker:Element,focus=false){
  const trigger=picker.querySelector<HTMLButtonElement>('.picker-trigger')!;
  picker.querySelector<HTMLElement>('.picker-options')!.hidden=true;
  trigger.setAttribute('aria-expanded','false');
  if(focus)trigger.focus();
}
export function installGameUi(){
  const tooltip=document.createElement('div');
  tooltip.id='game-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;
  document.body.append(tooltip);
  let owner:HTMLElement|undefined;
  let timer=0;
  const conceal=()=>{
    window.clearTimeout(timer);
    tooltip.hidden=true;owner=undefined;
  };
  const describe=(event:Event)=>{
    if(event instanceof PointerEvent&&event.pointerType==='touch')return;
    const button=(event.target as HTMLElement).closest<HTMLElement>('button');
    if(!button||button===owner)return;
    const name=button.getAttribute('title')??button.dataset.tooltip;
    conceal();
    if(!name||button.matches(':disabled'))return;
    button.removeAttribute('title');button.dataset.tooltip=name;
    owner=button;
    timer=window.setTimeout(()=>{
      if(!owner?.isConnected||owner.closest('[hidden],[inert]'))return;
      const rect=owner.getBoundingClientRect();
      tooltip.textContent=name;
      tooltip.hidden=false;
      tooltip.style.left=Math.max(5,Math.min(innerWidth-tooltip.offsetWidth-5,rect.left+(rect.width-tooltip.offsetWidth)/2))+'px';
      tooltip.style.top=(rect.bottom+tooltip.offsetHeight+8<innerHeight?rect.bottom+5:rect.top-tooltip.offsetHeight-5)+'px';
    },450);
  };
  document.addEventListener('pointerover',describe);
  document.addEventListener('focusin',describe);
  document.addEventListener('pointerout',event=>{if(owner&&(!(event.relatedTarget instanceof Node)||!owner.contains(event.relatedTarget)))conceal();});
  document.addEventListener('focusout',conceal);
  document.addEventListener('click',conceal);
  document.addEventListener('click',event=>{
    const target=event.target as HTMLElement;
    const root=target.closest('.game-picker');
    for(const open of document.querySelectorAll('.game-picker:has(.picker-trigger[aria-expanded=true])'))if(open!==root)closePicker(open);
    if(!root)return;
    const trigger=root.querySelector<HTMLButtonElement>('.picker-trigger')!;
    const list=root.querySelector<HTMLElement>('.picker-options')!;
    if(target.closest('.picker-trigger')){
      if(!list.hidden){closePicker(root);return;}
      list.hidden=false;trigger.setAttribute('aria-expanded','true');
      (list.querySelector<HTMLButtonElement>('[aria-selected=true]')??list.querySelector('button'))?.focus();
    }
    const option=target.closest<HTMLButtonElement>('[data-option]');
    if(!option)return;
    const input=root.querySelector<HTMLInputElement>('input')!;
    input.value=option.dataset.option!;
    for(const button of list.querySelectorAll('button'))button.setAttribute('aria-selected',String(button===option));
    trigger.firstElementChild!.textContent=option.textContent;
    closePicker(root,true);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  document.addEventListener('keydown',event=>{
    const root=(event.target as HTMLElement).closest('.game-picker');
    if(!root)return;
    const list=root.querySelector<HTMLElement>('.picker-options')!;
    if(list.hidden)return;
    const options=[...list.querySelectorAll<HTMLButtonElement>('button')];
    const i=options.indexOf(document.activeElement as HTMLButtonElement);
    if(event.key==='Escape'){
      event.stopPropagation();event.preventDefault();closePicker(root,true);
    }else if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)&&options.length){
      event.preventDefault();
      const index=event.key==='Home'?0:event.key==='End'?options.length-1:(i+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
      options[index].focus();
    }else if(event.key==='Tab')closePicker(root);
  },true);
  document.addEventListener('input',event=>{
    const range=event.target as HTMLInputElement;
    if(range.type==='range'&&range.nextElementSibling instanceof HTMLOutputElement)range.nextElementSibling.value=String(Math.round(Number(range.value)*100));
  });
  document.addEventListener('contextmenu',event=>{
    if((event.target as HTMLElement).closest('#world,#hud,#title,#overlay'))event.preventDefault();
  });
}
