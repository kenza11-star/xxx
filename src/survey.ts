import { expansionTerrain, floorBounds, labChapter, labGate, labWalls, regionSolids } from '../shared/layout.js';
import { chapters, regions } from '../shared/campaign.js';
import { goal, liveStations, locationChapter, stationPosition } from '../shared/rules.js';
import type { Player, Progress } from '../shared/rules.js';
import { freeField } from '../shared/world-mode.js';
import { escapeHtml } from './game-ui.js';
import { baseStations, constructionChapter, modules, onGrid } from '../shared/workshop.js';
import type { Solid } from '../shared/layout.js';

const left=floorBounds.left,back=floorBounds.back,columns=12,rows=10;
const width=floorBounds.right-left,height=floorBounds.front-back,cw=width/columns,ch=height/rows;
export const filters=['all','mission','services','resources','activities'] as const;
export type Filter=typeof filters[number];
const cell=(x:number,z:number)=>Math.min(columns-1,Math.max(0,Math.floor((x-left)/cw)))+columns*Math.min(rows-1,Math.max(0,Math.floor((z-back)/ch)));
export function reveal(discovered:Set<number>,x:number,z:number){
  for(const shiftX of [-2.2,0,2.2])for(const shiftZ of [-2.2,0,2.2])discovered.add(cell(x+shiftX,z+shiftZ));
}
export interface MapFrame {
  chapter:number;
  progress:Progress;
  players:Player[];
  time:number;
  level?:'all'|'ground'|'upper';
  cells:Set<number>;
  filter:Filter;
  tracking:string;
  waypoint?:readonly [number,number];
  names?:(name:string)=>string;
}
export function drawSurvey(frame:MapFrame){
  const {chapter,progress,players,time,cells,filter,tracking,waypoint}=frame;
  const tr=frame.names??((s:string)=>s);
  const region=regions[chapters[chapter].region];
  const current=chapter===locationChapter(progress);
  const props:Solid[]=constructionChapter(chapter)?(progress.workshop?.pieces??[]).map(piece=>({p:onGrid(piece),size:modules[piece.kind].size,yaw:piece.turn*Math.PI/2})):[];
  const solids=[...regionSolids(chapters[chapter].region,progress.activated.includes('base')).slice(4),...(expansionTerrain[chapter]??[]),
    ...(labChapter(chapter)?[...labWalls,...(progress.activated.includes('lab-fuse')?[]:[labGate])]:[]),...props];
  const rect=(x:number,z:number,w:number,h:number,fill:string,yaw=0)=>'<rect x="'+(x-w/2)+'" y="'+(z-h/2)+'" width="'+w+'" height="'+h+'" fill="'+fill+'"'+(yaw?' transform="rotate('+(-yaw*180/Math.PI)+' '+x+' '+z+')"':'')+'/>';
  const water=region.hazard?rect(region.hazard.x,region.hazard.z,region.hazard.rx*2,region.hazard.rz*2,'#2d6292'):'';
  const onLevel=(y:number)=>frame.level==='upper'?y>=1.55:frame.level==='ground'?y<1.55:true;
  const plan=solids.filter(solid=>frame.level==='upper'?solid.p[1]+solid.size[1]/2>=1.55:frame.level==='ground'?solid.p[1]-solid.size[1]/2<1.55:true).map(({p,size,yaw})=>rect(p[0],p[2],size[0],size[2],p[1]>1?'#516e89':'#3d5065',yaw)).join('');
  const veil=Array.from({length:columns*rows},(_,i)=>cells.has(i)?'':rect(left+(i%columns+.5)*cw,back+(Math.floor(i/columns)+.5)*ch,cw+.025,ch+.025,'#101721')).join('');
  const marker=(x:number,z:number,kind:string,color:string,r=.32)=>'<circle cx="'+x+'" cy="'+z+'" r="'+r+'" fill="'+color+'"><title>'+escapeHtml(tr(kind))+'</title></circle>';
  const marks=(current?liveStations(progress,time):baseStations(progress,chapter)).map(site=>{
    const [x,y,z]=current?(stationPosition(progress,site.id,time,players)??site.p):site.p;
    const objective=site.id===goal(progress)&&current&&!progress.ending&&!freeField(progress.field);
    if(!onLevel(y)||!objective&&!cells.has(cell(x,z))||site.secret&&!progress.workshop?.gear.includes('scanner')||progress.collected.includes(site.id))return '';
    const group=objective?'mission':['collect','carry','magnet'].includes(site.verb)?'resources':['race','vehicle','climb'].includes(site.verb)?'activities':'services';
    if(filter!=='all'&&filter!==group)return '';
    return marker(x,z,site.label,site.id===tracking?'#95e6e2':objective?'#79b9f5':group==='resources'?'#b1d8a4':'#b9c6dc',objective?.44:.27);
  }).join('');
  const units=current?players.filter((unit,i)=>unit.online&&(i===0||onLevel(unit.y))).map((unit,i)=>marker(unit.x,unit.z,i?'Squad unit':'Your unit',i?'#9de3dd':'#ffffff',i?.35:.46)).join(''):'';
  const grid=Array.from({length:columns-1},(_,i)=>'<path d="M'+(left+(i+1)*cw)+' '+back+'v'+height+'"/>').concat(
    Array.from({length:rows-1},(_,i)=>'<path d="M'+left+' '+(back+(i+1)*ch)+'h'+width+'"/>')).join('');
  const pin=waypoint?'<path d="M'+waypoint[0]+' '+(waypoint[1]-.52)+' l.52 .52 -.52 .52 -.52 -.52z" fill="none" stroke="#9ad8ff" stroke-width=".15"/>':'';
  return rect((floorBounds.right+left)/2,(floorBounds.front+back)/2,width,height,'#293b50')+water+plan+'<g stroke="#6b839c" opacity=".28" stroke-width=".055">'+grid+'</g><g opacity=".89">'+veil+'</g>'+marks+pin+units;
}
