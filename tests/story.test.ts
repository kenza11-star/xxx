import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaignChapters, chapters, stationsFor } from '../shared/campaign.js';
import { checkpointPlayer, initPhysics, Physics } from '../shared/physics.js';
import { act, goal, liveStations, loadProgress, newPlayer, newProgress, restartStory } from '../shared/rules.js';
import type { Player, Progress } from '../shared/rules.js';
import { activeScene, canWaystations, guardian, sceneElapsed, storyChapters, storyMissions, storyStart, trust } from '../shared/story.js';

function at(p:Progress,unit:Player,id:string,time:number,choice?:string,team=[unit]){
  const s=stationsFor(p.chapter).find(site=>site.id===id);
  assert.ok(s,'missing station '+id);
  [unit.x,unit.y,unit.z]=s.p;unit.grounded=true;
  return act(p,unit,team,{kind:s.verb,id,choice},time);
}

test('V4 adds ten playable chapters without changing saved campaign routes',()=>{
  assert.deepEqual(campaignChapters(newProgress().chapter),storyChapters);
  assert.equal(storyMissions.length,10);
  for (const chapter of storyChapters){
    assert.equal(chapters[chapter].steps.length,chapters[chapter].hints.length);
    for(const step of chapters[chapter].steps)assert.ok(stationsFor(chapter).some(site=>site.id===step),step);
  }
  for(const version of [1,2,3,4] as const)assert.deepEqual(loadProgress(newProgress(version)),newProgress(version));
  const bad=loadProgress({chapter:20,story:{choices:{'story-fin':'custom'},completed:[20,0,50],loop:1000,scene:{chapter:20,start:0}}});
  assert.deepEqual(bad.story,{choices:{},completed:[20],outcomes:[],loop:99});
});

test('solo route completes all ten chapters with charged circuits, carry rescue and three valid outcomes',()=>{
  for(const choice of ['commons','independent','waystations'] as const){
    const p=newProgress(),unit=newPlayer();
    assert.ok(p.story);
    const flags:Record<string,string>={'story-radio':'answer','story-fin':'stay','story-archive':'share','story-end':choice};
    const side:Record<number,string>={22:'story-weight',23:'rescue-cell',24:'story-charter',28:'story-service'};
    let time=0;
    for(const chapter of storyChapters){
      assert.equal(p.chapter,chapter);
      const {steps}=chapters[chapter];
      for(const [index,id] of steps.entries()){
        if(activeScene(p.story,chapter,time))act(p,unit,[unit],{kind:'scene',id:'skip'},time);
        if(index===1&&side[chapter])at(p,unit,side[chapter],time);
        assert.equal(goal(p),id);
        if(id==='story-bank')time=3.75;
        if(id==='story-contact')time=6;
        const result=at(p,unit,id,time,flags[id]);
        assert.ok(p.activated.includes(id),result);
      }
    }
    assert.equal(p.story.outcome,choice);
    assert.deepEqual(p.story.completed,storyChapters);
    assert.equal(trust(p.story),3);
    assert.ok(canWaystations(p.story,p.collected));
    const ids=liveStations(p).map(site=>site.id);
    assert.equal(ids.includes('story-commons-dock'),choice!=='independent');
    assert.equal(ids.includes('story-road-cache'),choice!=='commons');
    const saved=loadProgress(p);
    assert.equal(saved.story?.outcome,choice);
    assert.equal(saved.story?.scene,undefined);
    assert.equal(restartStory(saved)?.story?.loop,1);
    assert.equal(restartStory(saved,24)?.chapter,24);
    assert.equal(restartStory(saved,24)?.ending,'');
    assert.equal(saved.chapter,29);
  }
});

test('story decisions gate the hidden ending and a teammate can hold a live contact',()=>{
  const p=loadProgress({chapter:22,step:1}),host=newPlayer(),guest={...newPlayer(),x:4,z:-2};
  assert.match(at(p,host,'story-contact',5.8),/counterweight/);
  assert.match(at(p,host,'story-contact',2,undefined,[host,guest]),/green/);
  at(p,host,'story-contact',6,undefined,[host,guest]);
  assert.equal(goal(p),'story-power');
  const ending=loadProgress({chapter:29,step:1,collected:['story-charter'],story:{choices:{'story-fin':'rush','story-archive':'seal'}}});
  assert.match(at(ending,host,'story-end',0,'waystations'),/trust/);
  assert.equal(ending.ending,'');
  assert.match(at(ending,host,'story-end',0,'invented'),/Choose/);
});

test('leader film controls use the simulation timeline and checkpoint recovery does not reset the chapter',async()=>{
  await initPhysics();
  const p=newProgress(),host=newPlayer(),guest=newPlayer();
  at(p,host,'pip',2,undefined,[host,guest]);
  assert.ok(p.story?.scene);
  assert.match(act(p,guest,[host,guest],{kind:'scene',id:'skip'},3),/leader/);
  act(p,host,[host,guest],{kind:'scene',id:'pause'},3);
  assert.equal(sceneElapsed(p.story.scene,30),1);
  act(p,host,[host,guest],{kind:'scene',id:'resume'},30);
  assert.equal(sceneElapsed(p.story.scene,32),3);
  act(p,host,[host,guest],{kind:'scene',id:'skip'},32);
  assert.equal(activeScene(p.story,20,32),undefined);
  assert.equal(checkpointPlayer(p).z,5.9);
  for(const chapter of [22,26,28]){
    const progress=loadProgress({chapter,step:1});
    const physics=new Physics();
    physics.setChapter(chapter);physics.time=2;
    const machine=guardian(chapter,2,false)!;
    const driver={...newPlayer(),x:machine.p[0],y:machine.p[1],z:machine.p[2]};
    for(let i=0;i<15;i++){
      const current=guardian(chapter,physics.time,false)!;
      Object.assign(driver,{x:current.p[0],y:current.p[1],z:current.p[2]});
      physics.reconcile(driver);
      physics.move(driver,{x:0,z:0,jump:false,sprint:false},progress);
      physics.step();
    }
    assert.ok(driver.battery<100,'guardian did not draw charge in chapter '+chapter);
    physics.dispose();
  }
});
