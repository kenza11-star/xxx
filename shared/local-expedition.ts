import { callsign, readStyle } from './appearance.js';
import { tickFootball } from './workshop.js';
import { Physics, checkpointPlayer, fixedStep } from './physics.js';
import { act, cleanDrive, cooperativeDrive, disembark, loadProgress, locationChapter, neutral, tickRace } from './rules.js';
import type { Drive, Player, Progress } from './rules.js';

export interface ExpeditionFrame {
  progress:Progress;
  players:Record<string,Player>;
  time:number;
  tick:number;
}
interface Member { player:Player; drive:Drive; lastInput:number; lastAction:number; jump:boolean }
export class LocalExpedition {
  private physics=new Physics();
  private members=new Map<string,Member>();
  private progress:Progress;
  private tick=0;

  constructor(initial?:Progress){
    this.progress=loadProgress(initial);
    this.physics.setChapter(locationChapter(this.progress));
  }
  join(id:string) {
    if(this.members.has(id)||this.members.size>=4)return false;
    const player=checkpointPlayer(this.progress);
    player.x+=(this.members.size%2?1:-1)*Math.ceil(this.members.size/2)*.85;
    player.color=this.members.size;
    this.members.set(id,{player,drive:neutral,lastInput:0,lastAction:-9,jump:false});
    return true;
  }
  leave(id:string){
    const member=this.members.get(id);
    if(member){
      if(member.player.ride)disembark(this.progress,member.player,[...this.members.values()].map(value=>value.player));
      this.physics.remove(member.player);
    }
    this.members.delete(id);
  }
  handle(id:string,type:string,data:unknown,notice:(text:string,others:boolean)=>void){
    const member=this.members.get(id);
    if(!member)return;
    if(type==='ready'){if(typeof data==='boolean')member.player.ready=data;return;}
    if(type==='input'){
      member.drive=cleanDrive(data);
      member.jump ||= member.drive.jump;
      member.lastInput=this.tick;
      return;
    }
    if(!data||typeof data!=='object')return;
    const message=data as Record<string,unknown>;
    if(type==='appearance'){
      member.player.style=readStyle(message.style);
      if(message.name!==undefined)member.player.name=callsign(message.name);
      const color=Number(message.color),expression=Number(message.expression);
      if(Number.isInteger(color)&&color>=0&&color<4)member.player.color=color;
      if(Number.isInteger(expression)&&expression>=0&&expression<9)member.player.expression=expression;
      return;
    }
    if(type!=='action'||this.tick-member.lastAction<5||typeof message.id!=='string'||typeof message.kind!=='string'||message.id.length>40||message.kind.length>12)return;
    member.lastAction=this.tick;
    const oldChapter=locationChapter(this.progress);
    const oldProgress=JSON.stringify(this.progress);
    const result=act(this.progress,member.player,[...this.members.values()].map(entry=>entry.player),{
      id:message.id,kind:message.kind,choice:typeof message.choice==='string'?message.choice:undefined,
    },this.physics.time);
    if(oldChapter!==locationChapter(this.progress)){
      this.physics.setChapter(locationChapter(this.progress));
      for(const entry of this.members.values()){entry.drive=neutral;entry.jump=false;}
    }
    notice(result,oldProgress!==JSON.stringify(this.progress)||message.kind==='emote');
  }
  step(notice:(id:string,text:string,all?:boolean)=>void){
    this.tick++;
    const all=[...this.members.values()].map(member=>member.player);
    for(const [id,member] of this.members) {
      const recent=this.tick-member.lastInput<12;
      const result=this.physics.move(member.player,cooperativeDrive(this.progress,member.player,all,recent?{...member.drive,jump:member.jump||member.drive.jump}:neutral),this.progress,all);
      member.jump=false;
      if(result) notice(id,result);
      const race=tickRace(this.progress,member.player,fixedStep,all);
      if(race) notice(id,race,!member.player.race);
    }
    this.physics.step();
    if(tickFootball(this.progress,all,fixedStep))notice(all.length?'host':'','Football finished. Check your best score in the Workshop panel.',true);
  }
  snapshot():ExpeditionFrame {
    return {
      progress:structuredClone(this.progress),
      players:Object.fromEntries([...this.members.entries()].map(([id,entry])=>[id,structuredClone(entry.player)])),
      time:this.physics.time,tick:this.tick,
    };
  }
  dispose(){this.physics.dispose();}
}
