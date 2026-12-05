import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { Client } from 'colyseus.js';
import type { Room } from 'colyseus.js';
import { activeScene } from '../shared/story.js';
import { loadProgress } from '../shared/rules.js';
import type { Player, Progress } from '../shared/rules.js';

type Frame={progress:Progress;players:Record<string,Player>;time:number};
function next<T>(setup:(resolve:(value:T)=>void)=>void) {
  const where=new Error('Timed out waiting for room event');
  return new Promise<T>((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(where),5000);
    setup(value=>{clearTimeout(timeout);resolve(value);});
  });
}
function frames(room:Room){
  let current:Frame|null=null;
  const subscribers=new Set<(frame:Frame)=>void>();
  room.onMessage('frame',(frame:Frame)=>{
    current=frame;
    for(const callback of subscribers) callback(frame);
  });
  room.onMessage('notice',()=>{});
  return (condition:(frame:Frame)=>boolean)=>next<Frame>(done=>{
    if(current&&condition(current)){done(current);return;}
    const callback=(frame:Frame)=>{if(condition(frame)){subscribers.delete(callback);done(frame);}};
    subscribers.add(callback);
  });
}

test('real clients sync rescue carrying and V3 construction, reconnect and reopen an expedition', {timeout:20_000},async()=>{
  const vault=await mkdtemp(join(tmpdir(),'little-units-test-'));
  const proc=spawn(process.execPath,['--import','tsx','server/index.ts'],{
    env:{...process.env,PORT:'0',LITTLE_UNITS_DATA:vault},stdio:['ignore','pipe','pipe'],
  });
  const clients:Room[]=[];
  try {
    const port=await next<number>(done=>proc.stdout.on('data',data=>{
      const match=String(data).match(/server listening on (\d+)/);
      if(match) done(Number(match[1]));
    }));
    const client=new Client('http://127.0.0.1:'+port);
    const host=await client.create('expedition');
    clients.push(host);
    const waitHost=frames(host);
    const ownerKey=next<string>(done=>host.onMessage('expedition',done));
    host.send('hello');
    const key=await ownerKey;
    assert.match(key,/^[a-f0-9]{48}$/);
    for(let i=0;i<3;i++) {
      const visitor=await new Client('http://127.0.0.1:'+port).joinById(host.roomId);
      clients.push(visitor);frames(visitor);
    }
    await waitHost(frame=>Object.keys(frame.players).length===4);
    await assert.rejects(client.joinById(host.roomId));
    host.send('action',{id:'hatch',kind:'use'});
    assert.equal((await waitHost(frame=>frame.time>.25)).progress.chapter,20);
    const readyGuest=clients[1], craftingGuest=clients[2];
    readyGuest.send('appearance',{name:'Rover <two>'});
    readyGuest.send('ready',true);
    const craft={id:'one-2',kind:'craft-grid',choice:'af..:1,1,0,0'};
    readyGuest.send('action',craft);
    craftingGuest.send('action',craft);
    await waitHost(frame=>frame.players[readyGuest.sessionId].ready===true&&frame.progress.workshop?.stock?.w===2);
    const shared=await waitHost(frame=>frame.time>.6);
    assert.equal(shared.progress.workshop?.stock?.w,2);
    assert.equal(shared.players[readyGuest.sessionId].name,'Rover two');
    assert.equal(shared.progress.workshop?.bag.fiber,0);
    const walk=setInterval(()=>host.send('input',{x:.21,z:-1}),42);
    try {await waitHost(frame=>frame.players[host.sessionId].z<6.7);} finally {clearInterval(walk);}
    host.send('input',{x:0,z:0});
    host.send('action',{id:'pip',kind:'talk'});
    const last=clients[3];
    const waitLast=frames(last);
    const progressed=await waitHost(frame=>frame.progress.step===1);
    assert.ok(progressed.players[host.sessionId].z<7);
    assert.equal((await waitLast(frame=>frame.progress.story?.scene?.chapter===20)).progress.story?.scene?.start,progressed.progress.story?.scene?.start);
    last.send('action',{kind:'scene',id:'skip'});
    await waitHost(frame=>frame.time>progressed.time+.24);
    assert.ok(activeScene((await waitHost(()=>true)).progress.story,20,(await waitHost(()=>true)).time));
    host.send('action',{kind:'scene',id:'pause'});
    const paused=await waitLast(frame=>frame.progress.story?.scene?.pausedAt!==undefined);
    const lost=next<void>(done=>last.onLeave(()=>done()));
    last.connection.close();
    await lost;
    await waitHost(frame=>frame.players[last.sessionId]?.online===false);
    const rejoined=await client.reconnect(last.reconnectionToken);
    clients[3]=rejoined;
    const waitRejoined=frames(rejoined);
    rejoined.send('hello');
    assert.equal((await waitRejoined(frame=>frame.players[last.sessionId]?.online)).progress.step,1);
    assert.equal(rejoined.sessionId,last.sessionId);
    const reunited=await waitRejoined(frame=>frame.progress.story?.scene?.pausedAt!==undefined);
    assert.equal(reunited.progress.story?.scene?.pausedAt,paused.progress.story?.scene?.pausedAt);
    await waitHost(frame=>frame.time>(paused.progress.story?.scene?.pausedAt??0)+.21);
    host.send('action',{kind:'scene',id:'resume'});
    await waitRejoined(frame=>!!frame.progress.story?.scene&&frame.progress.story.scene.pausedAt===undefined);
    await waitHost(frame=>frame.time>reunited.time+.4);
    host.send('action',{kind:'scene',id:'skip'});
    await waitRejoined(frame=>!frame.progress.story?.scene);
    await Promise.all(clients.map(room=>room.leave()));
    clients.length=0;
    let resumed:Room|undefined;
    for(let attempt=0;attempt<12&&!resumed;attempt++) {
      try {resumed=await client.create('expedition',{resumeKey:key});}
      catch (error) {
        if(!String(error).includes('already live')) throw error;
        await new Promise(resolve=>setTimeout(resolve,120));
      }
    }
    assert.ok(resumed);
    clients.push(resumed);
    const waitResumed=frames(resumed);
    resumed.onMessage('expedition',()=>{});
    resumed.send('hello');
    assert.equal((await waitResumed(()=>true)).progress.step,1);

    const rescueKey='a'.repeat(48);
    await writeFile(join(vault,rescueKey+'.json'),JSON.stringify(loadProgress({chapter:10,step:1})));
    const carrier=await client.create('expedition',{resumeKey:rescueKey});
    clients.push(carrier);
    const observe=frames(carrier);
    const partner=await new Client('http://127.0.0.1:'+port).joinById(carrier.roomId);
    clients.push(partner);
    const observePartner=frames(partner);
    await observe(frame=>Object.keys(frame.players).length===2);
    const walkTo=async(room:Room,x:number,z:number)=>{
      let timer:ReturnType<typeof setInterval>|undefined;
      try {
        timer=setInterval(async()=>{
          try {
            const frame=await observe(()=>true);
            const position=frame.players[room.sessionId];
            const dx=x-position.x,dz=z-position.z;
            const scale=Math.max(.3,Math.hypot(dx,dz));
            room.send('input',{x:dx/scale,z:dz/scale});
          }catch{ /* The main condition reports timeouts. */ }
        },45);
        await observe(frame=>Math.hypot(x-frame.players[room.sessionId].x,z-frame.players[room.sessionId].z)<.55);
      }finally{clearInterval(timer);room.send('input',{x:0,z:0});}
    };
    await Promise.all([walkTo(carrier,-5.7,3.3),walkTo(partner,-4.8,3.35)]);
    carrier.send('action',{id:'rescue-cell',kind:'carry'});
    await observe(frame=>frame.players[carrier.sessionId].cargo);
    partner.send('action',{id:'rescue-cell',kind:'carry'});
    await observePartner(frame=>frame.players[carrier.sessionId].cargo&&frame.players[partner.sessionId].cargo);
    await Promise.all([walkTo(carrier,-3,-1.45),walkTo(partner,-2.2,-1.55)]);
    carrier.send('action',{id:'rescue-dock',kind:'deliver'});
    const rescue=await observePartner(frame=>frame.progress.step===2);
    assert.ok(rescue.progress.scrap>=3);
    assert.equal(rescue.players[partner.sessionId].cargo,false);
    assert.equal(rescue.players[carrier.sessionId].cargo,false);

    const buildKey='b'.repeat(48);
    await writeFile(join(vault,buildKey+'.json'),JSON.stringify(loadProgress({chapter:18,step:2})));
    const builder=await client.create('expedition',{resumeKey:buildKey});
    clients.push(builder);
    const watchBuild=frames(builder);
    const teammate=await new Client('http://127.0.0.1:'+port).joinById(builder.roomId);
    clients.push(teammate);
    const watchTeam=frames(teammate);
    await watchBuild(frame=>Object.keys(frame.players).length===2);
    teammate.send('action',{id:'charger',kind:'place',choice:'0,0,1'});
    const placed=await watchBuild(frame=>frame.progress.workshop?.pieces.length===1);
    assert.equal(placed.progress.workshop?.pieces[0].turn,1);
    assert.equal((await watchTeam(frame=>frame.progress.workshop?.pieces.length===1)).progress.workshop?.bag.alloy,1);
  } finally {
    await Promise.allSettled(clients.map(room=>room.leave()));
    proc.kill('SIGTERM');
    if(proc.exitCode===null&&proc.signalCode===null) await once(proc,'exit');
    await rm(vault,{recursive:true,force:true});
  }
});
