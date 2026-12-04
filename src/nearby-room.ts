import { LocalExpedition } from '../shared/local-expedition.js';
import type { ExpeditionFrame } from '../shared/local-expedition.js';
import type { Progress } from '../shared/rules.js';

type Mode='wifi'|'bluetooth';
type NearbyEvent={ticket:number;kind:string;id:string;value:string};
interface Bridge {
  host(ticket:number,mode:Mode):void;
  join(ticket:number,mode:Mode,address:string):void;
  paired():void;
  bluetoothSupported?():boolean;
  send(ticket:number,id:string,payload:string,replaceable:boolean):void;
  drop(ticket:number,id:string):void;
  close(ticket:number):void;
  frameRate(limit:number):void;
  copyCode(code:string):void;
}
declare global {interface Window {LittleUnitsNearby?:Bridge}}
type Packet={type:string;data?:unknown};
let generation=0;
export class NearbyRoom {
  sessionId='host';
  roomId='';
  reconnectionToken='';
  private authority:LocalExpedition|null=null;
  private ticket=++generation;
  private code='';
  private peers=new Set<string>();
  private incoming=new Map<string,ReturnType<typeof setTimeout>>();
  private timer?:ReturnType<typeof setInterval>;
  private timeout?:ReturnType<typeof setTimeout>;
  private listeners=new Map<string,(data:any)=>void>();
  private onExit?:(code:number)=>void;
  private closed=false;
  private lastTick=-1;
  private nextTick=0;
  private elapsed=0;

  private constructor(private bridge:Bridge,private mode:Mode) {
    window.addEventListener('little-units-nearby',this.receive as EventListener);
  }
  static open(mode:Mode,host:boolean,address:string,initial?:Progress):Promise<NearbyRoom> {
    const bridge=window.LittleUnitsNearby;
    if(!bridge)return Promise.reject(new Error('nearby-unavailable'));
    return new Promise((resolve,reject)=>{
      const room=new NearbyRoom(bridge,mode);
      room.onReady=()=>{
        clearTimeout(room.timeout);
        room.onFailure=undefined;
        resolve(room);
      };
      room.onFailure=(reason)=>{
        void room.leave();reject(new Error(reason));
      };
      room.timeout=setTimeout(()=>room.onFailure?.('nearby-timeout'),25000);
      if(host) {
        room.authority=new LocalExpedition(initial);
        room.authority.join(room.sessionId);
        room.code=mode==='wifi'?String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000):'';
        bridge.host(room.ticket,mode);
      } else {
        room.sessionId='';
        const parts=address.trim().split('/');
        room.code=parts[1]??'';
        bridge.join(room.ticket,mode,parts[0]);
      }
    });
  }
  private onReady?:()=>void;
  private onFailure?:(reason:string)=>void;
  onMessage(type:string,fn:(data:any)=>void) {this.listeners.set(type,fn);}
  onLeave(fn:(code:number)=>void){this.onExit=fn;}
  private post(id:string,type:string,data:unknown,replaceable=false) {
    this.bridge.send(this.ticket,id,JSON.stringify({type,data}),replaceable);
  }
  send(type:string,data?:unknown){
    if(type==='hello') {
      if(this.authority) this.broadcast();
      return;
    }
    if(this.authority) this.apply(this.sessionId,type,data);
    else this.post('host',type,data);
  }
  private apply(id:string,type:string,data:unknown){
    if(type==='ping'&&typeof data==='number'&&Number.isSafeInteger(data)){
      if(id===this.sessionId)this.emit('pong',data);else this.post(id,'pong',data);
      return;
    }
    this.authority?.handle(id,type,data,(message,all)=>{
      if(all||id===this.sessionId)this.emit('notice',{text:message});
      for(const peer of this.peers) if(all||peer===id)this.post(peer,'notice',{text:message});
    });
  }
  private emit(type:string,data:unknown){this.listeners.get(type)?.(data);}
  private broadcast(){
    if(!this.authority||this.closed)return;
    const frame=this.authority.snapshot();
    this.emit('frame',frame);
    for(const peer of this.peers)this.post(peer,'frame',frame,true);
  }
  private startClock(){
    let previous=performance.now();
    this.timer=setInterval(()=>{
      const now=performance.now();
      this.elapsed=Math.min(.18,this.elapsed+(now-previous)/1000);
      previous=now;
      while(this.elapsed>=1/30) {
        this.authority?.step((id,message,all)=>{
          if(all||id===this.sessionId)this.emit('notice',{text:message});
          for(const peer of this.peers)if(all||peer===id)this.post(peer,'notice',{text:message});
        });
        if(++this.nextTick%2===0)this.broadcast();
        this.elapsed-=1/30;
      }
    },1000/30);
  }
  private receive=(event:CustomEvent<NearbyEvent>)=>{
    const {ticket,kind,id,value}=event.detail;
    if(this.closed||ticket!==this.ticket)return;
    if(kind==='error'){if(this.onFailure)this.onFailure(value);else this.disconnect();return;}
    if(kind==='hosting'){
      this.roomId=this.code?value+'/'+this.code:'Bluetooth';
      this.startClock();
      this.onReady?.();
      return;
    }
    if(kind==='connected'){
      if(this.authority) this.incoming.set(id,setTimeout(()=>this.bridge.drop(this.ticket,id),8000));
      else this.post('host','hello',{code:this.code});
      return;
    }
    if(kind==='closed'){
      clearTimeout(this.incoming.get(id));this.incoming.delete(id);
      if(this.authority){this.peers.delete(id);this.authority.leave(id);this.broadcast();}
      else if(this.onFailure)this.onFailure('nearby-disconnected');else this.disconnect();
      return;
    }
    if(kind!=='packet')return;
    let packet:Packet;
    try {packet=JSON.parse(value);}catch{return;}
    if(!packet||typeof packet.type!=='string')return;
    if(this.authority){
      if(this.peers.has(id)){this.apply(id,packet.type,packet.data);return;}
      if(packet.type!=='hello'||(packet.data as {code?:string}|null)?.code!==this.code||!this.authority.join(id)){
        this.post(id,'rejected',null);
        setTimeout(()=>this.bridge.drop(this.ticket,id),250);
        return;
      }
      clearTimeout(this.incoming.get(id));this.incoming.delete(id);
      this.peers.add(id);
      this.post(id,'welcome',{id,roomId:this.roomId});
      this.broadcast();
    } else if(packet.type==='welcome'&&!this.sessionId){
      const welcome=packet.data as {id:string;roomId:string};
      if(!welcome||typeof welcome.id!=='string'||typeof welcome.roomId!=='string')return;
      this.sessionId=welcome.id;this.roomId=welcome.roomId;
      this.onReady?.();
    } else if(packet.type==='rejected') this.onFailure?.('nearby-code');
    else if(packet.type==='frame'&&this.sessionId){
      const frame=packet.data as ExpeditionFrame;
      if(!frame||typeof frame.tick!=='number'||frame.tick<=this.lastTick)return;
      this.lastTick=frame.tick;
      this.emit('frame',frame);
    } else if(packet.type==='notice'||packet.type==='pong')this.emit(packet.type,packet.data);
  };
  private disconnect(){void this.leave();this.onExit?.(1006);}
  async leave(){
    if(this.closed)return;
    this.closed=true;
    window.removeEventListener('little-units-nearby',this.receive as EventListener);
    clearInterval(this.timer);clearTimeout(this.timeout);
    for(const timeout of this.incoming.values())clearTimeout(timeout);
    this.incoming.clear();
    this.authority?.dispose();this.authority=null;
    this.bridge.close(this.ticket);
  }
}
