import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalExpedition } from '../shared/local-expedition.js';
import { initPhysics } from '../shared/physics.js';
import { loadProgress } from '../shared/rules.js';
import { FrameClock } from '../src/frame-rate.js';
import type { FrameLimit } from '../src/frame-rate.js';
import { NearbyRoom } from '../src/nearby-room.js';
import type { ExpeditionFrame } from '../shared/local-expedition.js';

before(async()=>{await initPhysics();});

test('render limits distinguish 30, 60 and the display rate',()=>{
  const count=(display:number,cap:FrameLimit)=>{
    const clock=new FrameClock();
    let draws=0;
    for(let tick=0;tick<display*10;tick++) if(clock.take(100+tick*1000/display,cap)!==null)draws++;
    return draws;
  };
  for(const refresh of [60,90,120,144]) {
    assert.equal(count(refresh,30),300);
    assert.equal(count(refresh,60),600);
    assert.equal(count(refresh,0),refresh*10);
  }
  assert.equal(count(20,60),200);
});
test('the host shares mission state and validates other players’ actions',()=>{
  const session=new LocalExpedition(loadProgress({chapter:0}));
  try {
    for(const id of ['host','one','two','three'])assert.equal(session.join(id),true);
    assert.equal(session.join('five'),false);
    let notice='';
    session.handle('one','action',{id:'hatch',kind:'use'},text=>notice=text);
    assert.match(notice,/Move closer/);
    for(let tick=0;tick<29;tick++){
      session.handle('one','input',{x:.16,z:-1},()=>{});
      session.step(()=>{});
    }
    session.handle('one','action',{id:'pip',kind:'talk'},text=>notice=text);
    const frame=session.snapshot();
    assert.equal(frame.progress.step,1);
    assert.ok(Math.abs(frame.players.host.z-9)<.005);
    assert.ok(frame.players.one.z<6);
    assert.match(notice,/You’re awake/);
    session.leave('one');
    assert.equal(session.snapshot().players.one,undefined);
  }finally{session.dispose();}
});
test('nearby transport exchanges room codes, frames and synchronized actions without HTTP',async()=>{
  const surface=new EventTarget();
  const scope=surface as unknown as Window;
  Object.defineProperty(globalThis,'window',{value:scope,configurable:true});
  const relay=(ticket:number,kind:string,id:string,value:string)=>{
    setTimeout(()=>surface.dispatchEvent(new CustomEvent('little-units-nearby',{detail:{ticket,kind,id,value}})),0);
  };
  let hostTicket=0,guestTicket=0;
  scope.LittleUnitsNearby={
    host(ticket){hostTicket=ticket;relay(ticket,'hosting','','192.168.2.4:4000');},
    join(ticket){guestTicket=ticket;relay(hostTicket,'connected','guest','');relay(ticket,'connected','host','');},
    send(ticket,_id,data) {
      if(ticket===hostTicket)relay(guestTicket,'packet','host',data);
      else relay(hostTicket,'packet','guest',data);
    },
    close(ticket){if(ticket===guestTicket)relay(hostTicket,'closed','guest','');},
    drop(){},paired(){},frameRate(){},copyCode(){},
  };
  const host=await NearbyRoom.open('wifi',true,'');
  const guest=await NearbyRoom.open('wifi',false,host.roomId);
  const snapshots:ExpeditionFrame[]=[];
  try {
    guest.onMessage('frame',snapshot=>snapshots.push(snapshot));
    guest.send('input',{x:.24,z:-1});
    const movement=setInterval(()=>guest.send('input',{x:.24,z:-1}),65);
    try {
      await new Promise<void>((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error('No authoritative position received')),4500);
        guest.onMessage('frame',(snapshot:ExpeditionFrame)=>{
          snapshots.push(snapshot);
          if(snapshot.players[guest.sessionId].z<6.5){clearTimeout(timeout);resolve();}
        });
      });
    }finally{clearInterval(movement);}
    guest.send('input',{x:0,z:0});
    const both=Promise.all([guest,host].map(room=>new Promise<number>((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('No shared objective update')),3000);
      room.onMessage('frame',(snapshot:ExpeditionFrame)=>{
        if(snapshot.progress.step===1){clearTimeout(timeout);resolve(snapshot.tick);}
      });
    })));
    guest.send('action',{id:'pip',kind:'talk'});
    const [clientTick,hostTick]=await both;
    assert.equal(clientTick,hostTick);
    assert.ok(snapshots.every((snapshot,i)=>i===0||snapshot.tick>snapshots[i-1].tick));
  }finally{
    await guest.leave();await host.leave();
    Reflect.deleteProperty(globalThis,'window');
  }
});
