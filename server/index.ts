import { callsign, readStyle } from '../shared/appearance.js';
import { tickFootball } from '../shared/workshop.js';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Server, Room } from '@colyseus/core';
import type { Client } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { act, cleanDrive, cooperativeDrive, disembark, loadProgress, locationChapter, neutral, newExpedition, newProgress, tickRace } from '../shared/rules.js';
import type { Drive, Player, Progress } from '../shared/rules.js';
import { checkpointPlayer, fixedStep, initPhysics, Physics } from '../shared/physics.js';

await initPhysics();

const vault=resolve(process.env.LITTLE_UNITS_DATA||'session-data');
const frontend=resolve(process.env.LITTLE_UNITS_FRONTEND||'dist');
mkdirSync(vault,{recursive:true});
const validKey=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{48}$/.test(value);
const fileFor=(key:string)=>resolve(vault,key+'.json');
const activeKeys=new Set<string>();
type Member={player:Player; drive:Drive; received:number; client:Client; acted:number; jump:boolean};
type WireAction={id?:unknown;kind?:unknown;choice?:unknown};
class Adventure extends Room {
  maxClients=4;
  private members=new Map<string,Member>();
  private progress:Progress=newProgress();
  private physics=new Physics();
  private key='';
  private host='';
  private frame=0;

  async onCreate(options:{resumeKey?:unknown;difficulty?:unknown;mission?:unknown;district?:unknown}) {
    this.progress=newExpedition(options.mission,options.difficulty,options.district);
    if(validKey(options.resumeKey)&&existsSync(fileFor(options.resumeKey))) {
      if(activeKeys.has(options.resumeKey)) throw new Error('That expedition is already live. Rejoin its room code.');
      try {
        this.progress=loadProgress(JSON.parse(readFileSync(fileFor(options.resumeKey),'utf8')));
        this.key=options.resumeKey;
      } catch { throw new Error('Could not read the saved expedition.'); }
    }
    if(!this.key) this.key=randomBytes(24).toString('hex');
    activeKeys.add(this.key);
    this.persist();
    this.physics.setChapter(locationChapter(this.progress));
    this.onMessage('hello',client=>{
      if(this.host===client.sessionId) client.send('expedition',this.key);
      this.sendFrame();
    });
    this.onMessage('ready',(client,value:unknown)=>{
      const member=this.members.get(client.sessionId);
      if(member&&typeof value==='boolean')member.player.ready=value;
    });
    this.onMessage('ping',(client,number:unknown)=>{
      if(typeof number==='number'&&Number.isSafeInteger(number))client.send('pong',number);
    });
    this.onMessage('input',(client,data:unknown)=>{
      const member=this.members.get(client.sessionId);
      if(!member) return;
      member.drive=cleanDrive(data);
      member.jump ||= member.drive.jump;
      member.received=this.frame;
    });
    this.onMessage('appearance',(client,data:{color?:number;expression?:number;style?:unknown;name?:unknown}|null)=>{
      const player=this.members.get(client.sessionId)?.player;
      if(!player||!data) return;
      player.style=readStyle(data.style);
      if(data.name!==undefined)player.name=callsign(data.name);
      if(Number.isInteger(data.color)&&data.color!>=0&&data.color!<4) player.color=data.color!;
      if(Number.isInteger(data.expression)&&data.expression!>=0&&data.expression!<9) player.expression=data.expression!;
    });
    this.onMessage('action',(client,data:WireAction|null)=>{
      const member=this.members.get(client.sessionId);
      if(!member||this.frame-member.acted<5||typeof data?.id!=='string'||typeof data.kind!=='string'||data.id.length>40||data.kind.length>12) return;
      member.acted=this.frame;
      const before=locationChapter(this.progress);
      const raw=JSON.stringify(this.progress);
      const result=act(this.progress,member.player,[...this.members.values()].map(v=>v.player),
        {id:data.id,kind:data.kind,choice:typeof data.choice==='string'?data.choice:undefined},this.physics.time);
      if(before!==locationChapter(this.progress)){
        this.physics.setChapter(locationChapter(this.progress));
        for(const value of this.members.values()){value.drive=neutral;value.jump=false;}
      }
      const changed=raw!==JSON.stringify(this.progress);
      if(changed) this.persist();
      if(changed||data.kind==='emote') this.broadcast('notice',{text:result,from:client.sessionId});
      else client.send('notice',{text:result});
      this.sendFrame();
    });
    this.setSimulationInterval(()=>{
      this.frame++;
      const all=[...this.members.values()].map(member=>member.player);
      for(const member of this.members.values()) {
        if(!member.player.online) continue;
        const notice=this.physics.move(member.player,cooperativeDrive(this.progress,member.player,all,this.frame-member.received<12?{...member.drive,jump:member.drive.jump||member.jump}:neutral),this.progress,all);
        member.jump=false;
        if(notice) member.client.send('notice',{text:notice});
        const finish=tickRace(this.progress,member.player,fixedStep,all);
        if(finish) {
          if(!member.player.race) this.persist();
          if(member.player.race) member.client.send('notice',{text:finish});
          else this.broadcast('notice',{text:'Unit '+(Array.from(this.members.values()).indexOf(member)+1)+' · '+finish});
        }
      }
      this.physics.step();
      if(tickFootball(this.progress,all,fixedStep)){this.persist();this.broadcast('notice',{text:'Football finished. Check your best score in the Workshop panel.'});}
      if(this.frame%2===0) this.sendFrame();
    },1000*fixedStep);
  }
  onJoin(client:Client) {
    const player=checkpointPlayer(this.progress);
    const first=[...this.members.values()].find(member=>member.player.online)?.player;
    if(first){player.x=Math.max(-10,Math.min(10,first.x-.9));player.z=Math.max(-11.7,Math.min(11,first.z+.6));player.y=first.y;}
    player.color=this.members.size%4;
    this.members.set(client.sessionId,{player,drive:neutral,client,received:0,acted:-20,jump:false});
    if(!this.host) {
      this.host=client.sessionId;
    }
  }
  async onLeave(client:Client,consented:boolean) {
    const member=this.members.get(client.sessionId);
    if(!member) return;
    if(member.player.ride){disembark(this.progress,member.player,[...this.members.values()].map(value=>value.player));this.persist();}
    member.player.online=false;
    member.drive=neutral;
    member.jump=false;
    if(!consented) {
      try {
        member.client=await this.allowReconnection(client,35);
        member.player.online=true;
        return;
      } catch { /* The reconnect window expired. */ }
    }
    this.physics.remove(member.player);
    this.members.delete(client.sessionId);
    if(this.host===client.sessionId) this.host='';
  }
  onDispose(){this.persist();activeKeys.delete(this.key);this.physics.dispose();}
  private sendFrame() {
    this.broadcast('frame',{progress:this.progress,players:Object.fromEntries([...this.members].map(([id,member])=>[id,member.player])),time:this.physics.time});
  }
  private persist(){
    if(!this.key) return;
    const file=fileFor(this.key);
    writeFileSync(file+'.tmp',JSON.stringify(this.progress),{mode:0o600});
    renameSync(file+'.tmp',file);
  }
}
const contentTypes:Record<string,string>={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg'};
function serve(req:IncomingMessage,res:ServerResponse) {
  const pathname=new URL(req.url??'/','http://localhost').pathname;
  if(pathname.startsWith('/matchmake/')) return;
  if(pathname==='/health') {
    res.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});
    res.end('{"status":"ok"}');
    return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;}
  let decoded:string;
  try {decoded=decodeURIComponent(pathname);}catch {res.writeHead(400).end();return;}
  if(decoded.includes('\0')) {res.writeHead(400).end();return;}
  const file=resolve(frontend,'.'+(decoded==='/'?'/index.html':decoded));
  if(!file.startsWith(frontend+sep)||!existsSync(file)||!statSync(file).isFile()){
    res.writeHead(404).end('Build the frontend with npm run build to serve it here.');
    return;
  }
  res.writeHead(200,{'Content-Type':contentTypes[extname(file)]??'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':pathname==='/build-info.json'?'no-store':file.includes(frontend+'/assets/')?'public, max-age=3600':'no-cache'});
  if(req.method==='HEAD'){res.end();return;}
  createReadStream(file).pipe(res);
}
const http=createServer(serve);
const server=new Server({transport:new WebSocketTransport({server:http,maxPayload:8192})});
server.define('expedition',Adventure);
const port=Number(process.env.PORT||2567);
await server.listen(port,'0.0.0.0');
const binding=http.address();
console.log('LITTLE UNITS server listening on '+(typeof binding==='object'?binding?.port:port));
