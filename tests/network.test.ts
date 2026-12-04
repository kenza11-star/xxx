import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { Client } from 'colyseus.js';
import type { Room } from 'colyseus.js';
import type { Player, Progress } from '../shared/rules.js';

type Frame={progress:Progress;players:Record<string,Player>;time:number};
function next<T>(setup:(resolve:(value:T)=>void)=>void) {
  return new Promise<T>((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('Timed out waiting for room event')),5000);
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

test('four real clients share authoritative progress, reconnect and reopen a persisted expedition', {timeout:20_000},async()=>{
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
    assert.equal((await waitHost(frame=>frame.time>.25)).progress.chapter,0);
    const walk=setInterval(()=>host.send('input',{x:.21,z:-1}),42);
    try {await waitHost(frame=>frame.players[host.sessionId].z<6.7);} finally {clearInterval(walk);}
    host.send('input',{x:0,z:0});
    host.send('action',{id:'pip',kind:'talk'});
    const last=clients[3];
    const progressed=await waitHost(frame=>frame.progress.step===1);
    assert.ok(progressed.players[host.sessionId].z<7);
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
  } finally {
    await Promise.allSettled(clients.map(room=>room.leave()));
    proc.kill('SIGTERM');
    if(proc.exitCode===null&&proc.signalCode===null) await once(proc,'exit');
    await rm(vault,{recursive:true,force:true});
  }
});
