import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapters, raceRoute, stationsFor } from '../shared/campaign.js';
import { avoidObstacles, walkPath } from '../shared/npc.js';
import { act, goal, loadProgress, newPlayer, newProgress, stationPosition, tickRace } from '../shared/rules.js';

test('V2 starts in its own five-mission campaign while V1 checkpoints still load',()=>{
  const saved=loadProgress({chapter:4,step:1,scrap:3});
  assert.equal(chapters[saved.chapter].title,'Missing Units');
  const progress=newProgress(2);
  const titles=[];
  const player=newPlayer();
  while(!progress.ending&&titles.length<8){
    const start=progress.chapter;
    titles.push(chapters[start].title);
    for(let i=0;i<chapters[start].steps.length;i++){
      const id=goal(progress);
      const site=stationsFor(start).find(site=>site.id===id)!;
      const p=stationPosition(progress,id)!;
      [player.x,player.y,player.z]=p;
      if(id==='blackout-plate')progress.activated.push('blackout-assist');
      if(id==='rescue-dock')player.cargo=true;
      const result=act(progress,player,[player],{id,kind:site.verb,choice:'connect'});
      assert.ok(!result.includes('Finish the current objective'));
    }
  }
  assert.deepEqual(titles,['Awakening','Blackout','Missing Unit','Giant Garden','Unknown Signal']);
});

test('the Blackout helper walks onto the contact before allowing the circuit to close',()=>{
  const p=loadProgress({chapter:9,step:1});
  const player={...newPlayer(),x:5,z:5};
  act(p,player,[player],{id:'blackout-assist',kind:'talk'},0);
  Object.assign(player,{x:2,z:-2});
  act(p,player,[player],{id:'blackout-plate',kind:'plate'},1);
  assert.equal(goal(p),'blackout-plate');
  act(p,player,[player],{id:'blackout-plate',kind:'plate'},12);
  assert.equal(goal(p),'blackout-exit');
});

test('two players can grip a reserve cell and finish the rescue together',()=>{
  const p=loadProgress({chapter:10,step:1});
  const one={...newPlayer(),x:-5.6,z:3},two={...newPlayer(),x:-4.7,z:3};
  act(p,one,[one,two],{id:'rescue-cell',kind:'carry'});
  act(p,two,[one,two],{id:'rescue-cell',kind:'carry'});
  assert.equal(two.cargo,true);
  Object.assign(one,{x:-3,z:-2});Object.assign(two,{x:-2.2,z:-2});
  act(p,one,[one,two],{id:'rescue-dock',kind:'deliver'});
  assert.equal(two.cargo,false);
  assert.equal(p.scrap,3);
});


test('circuit and relay course scores use ordered checkpoints and persist across saves',()=>{
  const kitchen=loadProgress({chapter:9}), unit={...newPlayer(),x:-11,z:6};
  act(kitchen,unit,[unit],{id:'circuit-trial',kind:'race'});
  assert.match(act(kitchen,unit,[unit],{id:'circuit-trial',kind:'checkpoint'}),/Approach/);
  for(const [x,y,z] of raceRoute('circuit-trial')){
    Object.assign(unit,{x,y,z});
    assert.equal(tickRace(kitchen,unit,1),undefined);
    act(kitchen,unit,[unit],{id:'circuit-trial',kind:'checkpoint'});
  }
  assert.equal(loadProgress(kitchen).records['circuit-trial-foot'],4);
  assert.equal(kitchen.scrap,2);
  const garden=loadProgress({chapter:11}), friend={...newPlayer(),x:10.2,z:5.1};
  Object.assign(unit,{x:10,z:5});
  act(garden,unit,[unit,friend],{id:'relay-trial',kind:'race'});
  const place=(player:typeof unit,index:number)=>[player.x,player.y,player.z]=raceRoute('relay-trial')[index];
  place(unit,0);tickRace(garden,unit,1,[unit,friend]);
  place(unit,1);
  assert.equal(tickRace(garden,unit,1,[unit,friend]),undefined);
  place(friend,1);tickRace(garden,unit,1,[unit,friend]);
  place(unit,2);tickRace(garden,unit,1,[unit,friend]);
  place(friend,3);tickRace(garden,unit,1,[unit,friend]);
  assert.equal(loadProgress(garden).records['relay-trial-relay'],5);
});


test('NPC navigation routes around solid machinery instead of crossing it',()=>{
  const path=avoidObstacles([[-3,0,0],[3,0,0]],[{p:[0,.7,0],size:[2,1.4,2]}]);
  assert.ok(path.length>2);
  for(let distance=0;distance<8;distance+=.18){
    const [x,,z]=walkPath(path,distance);
    assert.ok(Math.abs(x)>=1.3||Math.abs(z)>=1.3);
  }
});
