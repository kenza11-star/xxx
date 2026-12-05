import { escapeHtml } from './game-ui.js';

const labels:Record<string,string>={settings:'Settings',worlds:'Worlds','world-new':'Create world',map:'World map',customize:'Customize',inventory:'Inventory',craft:'Crafting',workshop:'Workshop',journal:'Journal',story:'Chapters and saves',multiplayer:'Multiplayer',lobby:'Room lobby',credits:'Credits',pause:'Paused',help:'Controls'};
const sections:Record<string,string[]>={worlds:['worlds','world-new','story'],'world-new':['worlds','world-new','story'],multiplayer:['multiplayer','help'],lobby:['lobby','map','journal'],settings:[],customize:[],map:['map','journal'],journal:['journal','map','story'],inventory:['inventory','craft','workshop'],craft:['inventory','craft','workshop'],workshop:['inventory','craft','workshop'],pause:[],credits:[],story:['story','worlds']};
export function layoutFor(name:string){return Object.hasOwn(sections,name)?name:'dialog';}
export function screenRail(name:string,tr:(value:string)=>string,atTitle:boolean){
  const nav=sections[name];
  if(!nav?.length)return '';
  return '<nav class="workspace-rail" aria-label="'+escapeHtml(tr('Related screens'))+'">'+nav.filter(id=>id!=='worlds'||atTitle).map(id=>
    '<button type="button" data-panel="'+id+'" aria-label="'+escapeHtml(tr(id===name?'Current screen':'Go to')+' · '+tr(labels[id]))+'"'+(id===name?' aria-current="page"':'')+'>'+escapeHtml(tr(labels[id]))+'</button>').join('')+'</nav>';
}
