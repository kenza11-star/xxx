import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaignChapters, chapters, stationsFor } from '../shared/campaign.js';
import { initPhysics, Physics } from "../shared/physics.js";
import { readWorkshop, tickFootball } from "../shared/workshop.js";
import { updatePassenger } from "../shared/vehicles.js";
import type { Drive } from "../shared/rules.js";
import { act, batteryCapacity, goal, loadProgress, nearby, newPlayer, newProgress } from '../shared/rules.js';

test('V3 games use the seven original missions and preserve V1 and V2 save indices',()=>{
  const next=newProgress(3);
  assert.deepEqual(campaignChapters(next.chapter).map(chapter=>chapters[chapter].title),[
    'Mechanical Rush','Garden Expedition','Lost Cargo','Signal Below','Digital Distortion','Home Builders','Sky Journey',
  ]);
  assert.equal(loadProgress({chapter:1,step:2}).chapter,1);
  assert.equal(loadProgress({chapter:11,step:2}).chapter,11);
  assert.deepEqual(loadProgress(next),next);
});

test('V3 modules charge at the bench, rotate, reject occupied cells and save safely',()=>{
  const p=loadProgress({chapter:18,step:2}),host={...newPlayer(),x:-12,z:-4.7},guest={...newPlayer(),x:-13.2,z:-5};
  assert.match(act(p,host,[host,guest],{kind:'craft',id:'energy'}),/Crafted/);
  assert.equal(batteryCapacity(p),125);
  assert.match(act(p,host,[host,guest],{kind:'place',id:'charger',choice:'0,0,1'}),/Built/);
  assert.match(act(p,host,[host,guest],{kind:'place',id:'charger',choice:'0,0,2'}),/occupied/);
  assert.match(act(p,guest,[host,guest],{kind:'access',id:'',choice:'host'}),/Only the host/);
  act(p,host,[host,guest],{kind:'access',id:'',choice:'host'});
  assert.match(act(p,guest,[host,guest],{kind:'process',id:''}),/Only the host/);
  assert.equal(loadProgress(p).workshop?.pieces[0].turn,1);
  assert.equal(readWorkshop({...p.workshop,pieces:[{kind:'charger',col:9,row:-1,turn:8}]}).pieces.length,0);
});

test('vehicle roles and fitting validation are authoritative',()=>{
  const p=loadProgress({chapter:15,step:1});
  const host={...newPlayer(),x:9.2,z:6.1},guest={...newPlayer(),x:9.4,z:6.1};
  const third={...newPlayer(),x:9.8,z:6.1};
  const interact={id:'v3-truck',kind:'vehicle'};
  act(p,host,[host,guest,third],interact);
  assert.equal(host.ride?.seat,'driver');
  act(p,guest,[host,guest,third],interact);
  assert.equal(guest.ride?.seat,'passenger');
  assert.match(act(p,third,[host,guest,third],interact),/No passenger seat/);
  Object.assign(host,{x:9.1,z:-.4});
  assert.equal(updatePassenger(guest,[host,guest]),true);
  assert.ok(Math.hypot(guest.x-host.x,guest.z-host.z)<.6);
  assert.equal(nearby(p,host,0,[host,guest])?.id,'cargo-load');
  act(p,host,[host,guest],{id:'cargo-load',kind:'use'});
  assert.equal(host.cargo,true);
  assert.equal(goal(p),'garage-unload');
  act(p,host,[host,guest],{id:'',kind:'exit'});
  assert.equal(guest.vehicle,false);
  assert.deepEqual(loadProgress(p).workshop?.parking['v3-truck'],[9.1,0,-.4]);
});

test('Rapier vehicle motion accelerates, stops and controls water and flight height',async()=>{
  await initPhysics();
  const step=(chapter:number,id:string,x:number,z:number)=>{
    const progress=loadProgress({chapter,activated:['craft-airframe']});
    const physics=new Physics(),player={...newPlayer(),x,z};
    physics.setChapter(chapter);
    act(progress,player,[player],{id,kind:'vehicle'});
    assert.equal(player.vehicle,true);
    return {physics,player,tick:(direction:Drive,frames:number)=>{
      for(let i=0;i<frames;i++){physics.move(player,direction,progress);physics.step();}
    }};
  };
  const kart=step(13,'v3-kart',10.5,6.1);
  kart.tick({x:0,z:1,sprint:false,jump:false},25);
  assert.ok(kart.player.speed>4);
  kart.tick({x:0,z:0,sprint:false,jump:false},24);
  assert.ok(kart.player.speed<.1);
  kart.physics.dispose();
  const skiff=step(14,'v3-skiff',10.7,-5.6);
  skiff.tick({x:1,z:0,sprint:true,jump:false},160);
  assert.ok(skiff.player.x>15&&skiff.player.x<=16.8);
  assert.ok(skiff.player.y<.25);
  skiff.physics.dispose();
  const drone=step(17,'v3-drone',9.2,5.5);
  drone.tick({x:0,z:0,sprint:false,jump:true},64);
  assert.ok(drone.player.y>2.7&&drone.player.y<=3.95);
  drone.tick({x:0,z:0,sprint:false,jump:false},76);
  assert.ok(drone.player.y<.5);
  drone.physics.dispose();
});

test('football times out with a score and can be restarted',()=>{
  const p=loadProgress({chapter:18}),unit={...newPlayer(),x:5.6,z:9.3};
  act(p,unit,[unit],{id:'v3-football',kind:'use'});
  const ball=p.workshop?.football;
  assert.ok(ball);
  Object.assign(ball,{x:8.9,z:9.5,vx:6,remaining:.09});
  for(let i=0;i<4;i++)tickFootball(p,[unit],1/30);
  assert.equal(loadProgress(p).workshop?.goals,1);
  act(p,unit,[unit],{id:'v3-football',kind:'use'});
  assert.equal(p.workshop?.football?.remaining,60);
});

test('V3 objectives gate conveyor, pond, cargo, lab, construction and flight in order',()=>{
  const p=newProgress(3),player=newPlayer();
  const current=(choice?:string)=>{
    const target=goal(p);
    const site=stationsFor(p.chapter).find(item=>item.id===target)!;
    const [x,y,z]=site.p;
    Object.assign(player,{x,y,z});
    return act(p,player,[player],{id:target,kind:site.verb,choice});
  };
  const board=(id:string)=>{
    const site=stationsFor(p.chapter).find(item=>item.id===id)!;
    [player.x,player.y,player.z]=site.p;
    return act(p,player,[player],{id,kind:'vehicle'});
  };
  current();current();
  assert.equal(goal(p),'belt-switch');
  current();current();assert.equal(p.chapter,14);
  current();current();current();
  assert.match(current(),/Use the skiff/);
  board('v3-skiff');current();assert.equal(p.chapter,15);
  current();assert.match(current(),/trail truck/);
  board('v3-truck');current();current();assert.equal(p.chapter,16);
  current();current();current();current();assert.equal(p.chapter,17);
  current();current();current();current();assert.equal(p.chapter,18);
  current();current();
  assert.match(current(),/Craft Energy/);
  Object.assign(player,{x:-12,z:-4.7});
  act(p,player,[player],{id:'energy',kind:'craft'});
  act(p,player,[player],{id:'charger',kind:'place',choice:'1,0,2'});
  current();current();assert.equal(p.chapter,19);
  current();
  assert.match(current(),/Flight Coupler/);
  Object.assign(player,{x:10.4,z:4.2});
  act(p,player,[player],{id:'airframe',kind:'craft'});
  current();assert.match(current(),/Fly the Paperwing/);
  board('v3-aircraft');current();
  player.y=0;
  act(p,player,[player],{id:'',kind:'exit'});
  current('connect');
  assert.equal(loadProgress(p).ending,'connect');
});

test('vehicle recovery releases passengers and leaves the last safe parking position',async()=>{
  await initPhysics();
  const progress=loadProgress({chapter:15});
  const driver={...newPlayer(),x:9.2,z:6.1}, passenger={...newPlayer(),x:9.3,z:6.1};
  const units=[driver,passenger];
  for(const unit of units)act(progress,unit,units,{id:'v3-truck',kind:'vehicle'});
  const physics=new Physics();
  physics.setChapter(15);
  driver.battery=0;
  assert.match(physics.move(driver,{x:0,z:0,jump:false,sprint:false},progress,units)??'',/Recovered/);
  assert.equal(passenger.ride,undefined);
  assert.equal(passenger.vehicle,false);
  assert.equal(progress.workshop?.parking['v3-truck'],undefined);
  physics.dispose();
});
