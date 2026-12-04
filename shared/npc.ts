import type { Point, RegionId, Station } from './campaign.js';
import { floorBounds, labWalls, regionSolids } from './layout.js';
import type { Solid } from './layout.js';

const contact:Point=[4,0,-2];
const helperPath:readonly Point[]=[[5,0,5],[3.5,0,3],[3.5,0,.1],contact];
const routines=new WeakMap<Station,readonly Point[]>();
let assistantRoute:readonly Point[]|undefined;

export function walkPath(path:readonly Point[],distance:number):Point {
  let left=Math.max(0,distance);
  for(let i=1;i<path.length;i++){
    const start=path[i-1],end=path[i];
    const segment=Math.hypot(end[0]-start[0],end[1]-start[1],end[2]-start[2]);
    if(segment===0)continue;
    if(left<=segment){
      const blend=left/segment;
      return [start[0]+(end[0]-start[0])*blend,start[1]+(end[1]-start[1])*blend,start[2]+(end[2]-start[2])*blend];
    }
    left-=segment;
  }
  return path[path.length-1];
}
type Bounds={left:number;right:number;back:number;front:number};
function overlapsSegment(start:Point,end:Point,box:Bounds) {
  let enter=0,exit=1;
  for(const [axis,min,max] of [[0,box.left,box.right],[2,box.back,box.front]] as const) {
    const distance=end[axis]-start[axis];
    if(Math.abs(distance)<1e-6){
      if(start[axis]<=min||start[axis]>=max)return false;
      continue;
    }
    const first=(min-start[axis])/distance,last=(max-start[axis])/distance;
    enter=Math.max(enter,Math.min(first,last));exit=Math.min(exit,Math.max(first,last));
    if(enter>=exit)return false;
  }
  return true;
}
export function avoidObstacles(path:readonly Point[],solids:readonly Solid[]):readonly Point[]{
  const boxes:Bounds[]=solids.filter(({p,size})=>p[1]-size[1]/2<1.15&&p[1]+size[1]/2>.24).map(({p,size,yaw=0})=>{
    const x=(Math.abs(Math.cos(yaw))*size[0]+Math.abs(Math.sin(yaw))*size[2])/2+.39;
    const z=(Math.abs(Math.cos(yaw))*size[2]+Math.abs(Math.sin(yaw))*size[0])/2+.39;
    return {left:p[0]-x,right:p[0]+x,back:p[2]-z,front:p[2]+z};
  });
  const reachable=(a:Point,b:Point)=>!boxes.some(box=>overlapsSegment(a,b,box));
  const corners=boxes.flatMap(box=>[box.left-.045,box.right+.045].flatMap(x=>[box.back-.045,box.front+.045].map(z=>[x,0,z] as Point)))
    .filter(([x,,z])=>x>floorBounds.left+.4&&x<floorBounds.right-.4&&z>floorBounds.back+.4&&z<floorBounds.front-.4)
    .filter(([x,,z])=>!boxes.some(box=>x>box.left&&x<box.right&&z>box.back&&z<box.front));
  const result:Point[]=[path[0]];
  for(const goal of path.slice(1)){
    const origin=result.at(-1)!;
    if(reachable(origin,goal)){result.push(goal);continue;}
    const graph=[origin,goal,...corners];
    const distances=graph.map(()=>Infinity),visited=graph.map(()=>false),parents=graph.map(()=>-1);
    distances[0]=0;
    for(let scans=0;scans<graph.length;scans++){
      let best=-1;
      for(let i=0;i<graph.length;i++)if(!visited[i]&&(best<0||distances[i]<distances[best]))best=i;
      if(best<0||!Number.isFinite(distances[best])||best===1)break;
      visited[best]=true;
      for(let i=1;i<graph.length;i++){
        if(visited[i]||!reachable(graph[best],graph[i]))continue;
        const cost=distances[best]+Math.hypot(graph[best][0]-graph[i][0],graph[best][2]-graph[i][2]);
        if(cost<distances[i]){distances[i]=cost;parents[i]=best;}
      }
    }
    if(parents[1]<0)continue;
    const detour:Point[]=[];
    for(let i=1;i!==0;i=parents[i])detour.push(graph[i]);
    result.push(...detour.reverse());
  }
  return result;
}
export function npcLocation(site:Station,time:number,region:RegionId,assisting:boolean,since?:number):Point {
  if(site.id==='blackout-assist'&&assisting){
    assistantRoute??=avoidObstacles(helperPath,regionSolids('kitchen').slice(4));
    return since===undefined?contact:walkPath(assistantRoute,(time-since)*1.85);
  }
  if(!site.routine)return site.p;
  let route=routines.get(site);
  if(!route){
    route=avoidObstacles(site.routine,[...regionSolids(region).slice(4),...(site.id==='lab-npc'?labWalls:[])]);
    route=[...route,...route.slice(0,-1).reverse()];
    routines.set(site,route);
  }
  const phase=((time%16)+16)%16;
  return walkPath(route,(phase-2)*.84);
}
