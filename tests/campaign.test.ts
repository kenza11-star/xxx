import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chapters, finales, raceRoute, stationsFor } from '../shared/campaign.js';
import type { Point } from '../shared/campaign.js';
import { act, cleanDrive, distance, goal, loadProgress, neutral, newPlayer, newProgress, stationPosition, tickRace } from '../shared/rules.js';
import type { Drive, Progress } from '../shared/rules.js';
import { activeScene, guardian } from '../shared/story.js';
import { fixedStep, initPhysics, Physics } from '../shared/physics.js';

before(async()=>{await initPhysics();});
const physics=new Set<Physics>();
after(()=>{for(const world of physics)world.dispose();});

function expedition(version:1|2|3|4=1) {
  const world=new Physics();
  physics.add(world);
  const progress=newProgress(version),player=newPlayer();
  world.setChapter(progress.chapter);
  const step=(motion:Drive)=>{
    world.move(player,motion,progress);
    world.step();
  };
  const wait=(frames=28)=>{for(let i=0;i<frames;i++)step(neutral);};
  const walk=(x:number,z:number,jump=false)=>{
    for(let f=0;f<200;f++){
      const dx=x-player.x,dz=z-player.z;
      if(Math.hypot(dx,dz)<.145) return;
      const length=Math.hypot(dx,dz);
      step({x:dx/length,z:dz/length,jump:jump&&f===0,sprint:false});
    }
    assert.fail('Could not walk to '+[x,z]+' from '+[player.x,player.y,player.z]);
  };
  const use=(id:string,choice?:string)=>{
    const site=stationsFor(progress.chapter).find(site=>site.id===id)!;
    assert.ok(site);
    const position=stationPosition(progress,id,world.time,[player])!;
    assert.ok(distance(player,position)<2.1,id+' was unreachable: '+distance(player,position));
    const chapter=progress.chapter;
    const result=act(progress,player,[player],{id,kind:site.verb,choice},world.time);
    if(progress.chapter!==chapter) world.setChapter(progress.chapter);
    return result;
  };
  const at=(id:string,x?:number,z?:number)=>{
    const site=stationsFor(progress.chapter).find(site=>site.id===id)!;
    walk(x??site.p[0],z??site.p[2]);
    use(id);
  };
  return {world,progress,player,walk,wait,use,at,step};
}
test('completes the eight-chapter solo route using real movement and jumps',()=>{
  const {progress,player,walk,wait,use,at}=expedition();
  wait(2);
  at('pip');at('core');at('breaker');at('hatch');
  assert.equal(progress.chapter,1);
  at('tess');at('axle');at('relay',-2,-4.3);at('vent');
  assert.equal(progress.chapter,2);
  at('kettle');at('weight');at('plate');at('garden-door');
  assert.equal(progress.chapter,3);
  at('fern');
  walk(-2.4,3.65);
  walk(-2.4,1.8,true);wait(24);
  assert.ok(player.y>.40);
  walk(-2.4,-.14,true);wait(24);
  assert.ok(player.y>1);
  walk(-2.4,-2.5,true);wait(24);
  assert.ok(player.y>1.5);
  use('gauge'); at('burrow');
  assert.equal(progress.chapter,4);
  at('ash');at('stasis');at('terminal');
  assert.equal(progress.chapter,5);
  at('echo');at('gravity');
  walk(-2,1.4);walk(-2,-.4,true);wait(55);
  assert.ok(player.y>1.25);
  walk(-2.5,-4.4,true);wait(55);
  assert.ok(player.y>2.3);
  use('memory');at('disconnect');
  assert.equal(progress.chapter,6);
  at('origin');at('u-scrap');at('base');at('lab-door');
  assert.equal(progress.chapter,7);
  at('home-pip');walk(0,-9);use('decision','connect');
  assert.equal(progress.ending,'connect');
  assert.equal(finales[progress.ending].title,'Many Little Lights');
  assert.deepEqual(loadProgress(progress),progress);
});
test('can select either ending and cannot change a recorded choice',()=>{
  for(const choice of ['connect','free'] as const){
    const progress=loadProgress({chapter:7,step:1}),player={...newPlayer(),x:0,z:-9};
    act(progress,player,[player],{id:'decision',kind:'choose',choice});
    assert.equal(progress.ending,choice);
    act(progress,player,[player],{id:'decision',kind:'choose',choice:choice==='free'?'connect':'free'});
    assert.equal(progress.ending,choice);
  }
});
test('twin contacts check player proximity and support an offline counterweight',()=>{
  const progress=loadProgress({chapter:2,step:1});
  const p={...newPlayer(),x:2,z:-2},friend={...newPlayer(),x:4,z:-2};
  const plate={id:'plate',kind:'plate'};
  assert.match(act(progress,p,[p],plate),/counterweight/);
  friend.online=false;
  assert.match(act(progress,p,[p,friend],plate),/counterweight/);
  friend.online=true;
  act(progress,p,[p,friend],plate);
  assert.equal(goal(progress),'garden-door');
  progress.step=1;
  p.x=4.8;p.z=1;
  act(progress,p,[p],{id:'weight',kind:'magnet'});
  p.x=2;p.z=-2;
  act(progress,p,[p],plate);
  assert.equal(goal(progress),'garden-door');
});
test('races require the ordered gates and store the quickest times separately',()=>{
  const progress=loadProgress({chapter:1});
  const player={...newPlayer(),x:5,z:4};
  act(progress,player,[player],{id:'rc',kind:'vehicle'});
  assert.equal(player.vehicle,true);
  player.x=6;player.z=-1;
  act(progress,player,[player],{id:'b-race',kind:'race'});
  const go=([x,y,z]:Point,dt:number)=>{
    Object.assign(player,{x,y,z});
    return tickRace(progress,player,dt);
  };
  const racePoints=raceRoute('b-race');
  go(racePoints[2],1);
  assert.equal(player.race?.gate,0);
  for(const point of racePoints) go(point,1);
  assert.equal(player.race,null);
  assert.equal(progress.records['b-race-cart'],6);
  act(progress,player,[player],{id:'',kind:'exit'});
  assert.equal(player.vehicle,false);
});
test('authority rejects invalid input and interactions and preserves consistent saves',()=>{
  assert.deepEqual(cleanDrive({x:Infinity,z:-4,jump:1,sprint:true}),{x:0,z:-1,jump:false,sprint:true});
  const p=newProgress(1), player=newPlayer();
  assert.match(act(p,player,[player],{id:'breaker',kind:'pulse'}),/closer/);
  assert.equal(goal(p),chapters[0].steps[0]);
  const malformed=loadProgress({chapter:-8,step:97,scrap:-1,collected:['foo','foo',null],ending:'free',records:{'b-race-cart':-3}});
  assert.equal(malformed.ending,'');
  assert.equal(malformed.scrap,0);
  assert.equal(malformed.step,3);
  assert.deepEqual(malformed.collected,['foo']);
});

test('cargo, pushing, and post-campaign travel preserve shared progress',()=>{
  const p=newProgress(1), player={...newPlayer(),x:4.8,z:6.3};
  act(p,player,[player],{id:'w-push',kind:'push'});
  assert.equal(p.scrap,2);
  player.x=-5.4;player.z=2.6;
  act(p,player,[player],{id:'w-cell',kind:'carry'});
  assert.equal(player.cargo,true);
  player.x=6;player.z=-8.5;
  act(p,player,[player],{id:'w-deliver',kind:'deliver'});
  assert.equal(player.cargo,false);
  assert.equal(p.scrap,5);
  assert.match(act(p,player,[player],{id:'3',kind:'travel'}),/Finish the campaign/);
  p.chapter=7;p.ending='free';
  assert.match(act(p,player,[player],{id:'3',kind:'travel'}),/Backyard/);
  assert.equal(player.z,9);
  assert.equal(loadProgress(p).visit,3);
});

test('expands the usable workshop and gives the fabricated shelter real collision',()=>{
  const {world,progress,player,walk,wait}=expedition();
  wait(2);
  walk(13,9);
  assert.ok(player.x>12,'the floor beyond the old invisible wall is traversable');
  progress.chapter=6;
  progress.activated.push('base');
  Object.assign(player,{x:6,y:0,z:2.6});
  world.setChapter(6);
  const walkForward={x:0,z:-1,jump:false,sprint:false};
  for(let i=0;i<32;i++){world.move(player,walkForward,progress);world.step();}
  assert.ok(player.y>.48,'the robot steps onto the ramp and stands above the platform mesh');
  const sideward={x:1,z:0,jump:false,sprint:false};
  for(let i=0;i<36;i++){world.move(player,sideward,progress);world.step();}
  assert.ok(player.x<7,'the robot does not pass through the support post');
});

test('plays V2 physically from workshop to the hidden lab using solo assistance',()=>{
  const {progress,player,walk,wait,use,at,step}=expedition(2);
  wait(2);
  at('pip');at('core');at('breaker');at('hatch');
  assert.equal(progress.chapter,9);
  at('kettle');at('blackout-assist',4.5,5.3);
  walk(2,-2);wait(150);use('blackout-plate');at('blackout-exit');
  assert.equal(progress.chapter,10);
  at('rescue-ash');at('rescue-cell');at('rescue-dock');
  at('rescue-fin',.52,-2.5);
  walk(.5,-7);walk(.5,-10);at('rescue-exit');
  assert.equal(progress.chapter,11);
  at('fern');walk(-2.4,3.65);
  walk(-2.4,1.8,true);wait(24);
  walk(-2.4,-.14,true);wait(24);
  walk(-2.4,-2.5,true);wait(24);
  assert.ok(player.y>1.5);
  use('gauge');
  walk(-2.4,-5.5);at('garden-lock');at('garden-exit');
  assert.equal(progress.chapter,12);
  at('lab-beacon');
  walk(9.4,4.5);
  for(let i=0;i<20;i++)step({x:1,z:0,jump:false,sprint:false});
  assert.ok(player.x<10.4,'the unopened laboratory is physically blocked');
  at('lab-fuse',8.4,3);
  walk(9.5,4.5);walk(12.9,4.5);
  at('lab-npc',13.2,6.6);
  walk(15,4.3);use('lab-final','connect');
  assert.equal(progress.ending,'connect');
  assert.ok(progress.activated.includes('rescue-dock'));
  assert.equal(loadProgress(progress).chapter,12);
});


test('V3 conveyor controls and exit are reachable over solid service stairs',()=>{
  const {progress,player,walk,wait,use,at}=expedition(3);
  wait(2);
  at('pip');at('core');
  walk(-6,-1.68);walk(-6,-2.7,true);wait(23);
  assert.ok(player.y>.42);
  walk(-6,-3.73,true);wait(23);
  assert.ok(player.y>.83);
  walk(-7,-4.65,true);wait(22);
  assert.ok(player.y>1.43);
  use('belt-switch');
  walk(-3,-4.5);at('belt-service');
  assert.equal(progress.chapter,14);
});

test('reaches the Workshop calibration drawer over its physical service steps',()=>{
  const {world,progress,player,walk,wait}=expedition(4);
  walk(11.4,5.5);
  walk(11.4,4.25);
  walk(11.4,3.2,true);
  wait(25);
  assert.ok(player.y>.85);
  walk(11.4,2.6,true);
  wait(25);
  assert.ok(player.y>1.5);
  act(progress,player,[player],{id:'bench-slide',kind:'climb'},world.time);
  wait(16);
  assert.ok(player.y>3.65);
  assert.match(act(progress,player,[player],{id:'bench-latch',kind:'magnet'},world.time),/slides open/);
  assert.match(act(progress,player,[player],{id:'bench-cache',kind:'collect'},world.time),/spare circuits/);
});

test('walks the complete V4 campaign through actual Rapier scenery to a secret ending',()=>{
  const {world,progress,player,walk,wait,use,at}=expedition(4);
  const skip=()=> {
    assert.ok(activeScene(progress.story,progress.chapter,world.time));
    act(progress,player,[player],{id:'skip',kind:'scene'},world.time);
  };
  const safePhase=()=> {
    for(let i=0;i<275&&guardian(progress.chapter,world.time,false)?.active;i++)wait(1);
    assert.equal(guardian(progress.chapter,world.time,false)?.active,false);
  };
  at('pip');skip();at('core');at('breaker');at('hatch');
  at('tess');skip();at('axle');walk(-2,-4.3);use('story-radio','answer');at('vent');
  at('story-reset');skip();at('story-weight');walk(2,-.56);safePhase();use('story-contact');at('story-power');
  at('rescue-ash');skip();at('rescue-cell');at('rescue-dock');walk(-.5,-3);use('story-fin','stay');
  walk(.5,-7);walk(.5,-10);at('rescue-exit');
  at('fern');skip();
  walk(-2.4,3.65);
  walk(-2.4,1.8,true);wait(24);
  walk(-2.4,-.14,true);wait(24);
  walk(-2.4,-2.5,true);wait(24);
  assert.ok(player.y>1.5);
  use('gauge');walk(-2.4,-5.5);at('story-sluice');
  walk(4,-11);walk(-11,-11);walk(-12.5,-3.8);walk(-15.1,-3.45);at('story-charter');
  walk(-15.1,-3.45);walk(-10,-3.4);walk(-9,-9);at('burrow');
  at('lab-beacon');skip();at('lab-fuse',8.4,3);
  walk(9.5,4.5);walk(12.9,4.5);at('story-zero');at('story-terminal',15,4.55);
  at('echo');skip();at('gravity');
  walk(-2,1.4);walk(-2,-.4,true);wait(55);walk(-2.5,-4.4,true);wait(55);
  assert.ok(player.y>2.3);
  safePhase();use('story-bank');at('disconnect');
  at('story-record');skip();walk(3,3);use('story-archive','share');walk(.5,-7);at('story-lift');
  at('story-tess',1,5);skip();at('story-east');walk(4,-3);walk(-4,-3);at('story-west');at('story-home');
  at('story-pip');skip();walk(0,-10);use('story-end','waystations');
  assert.equal(progress.story?.outcome,'waystations');
});
