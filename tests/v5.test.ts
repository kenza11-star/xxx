import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { act, loadProgress, locationChapter, newPlayer, newProgress } from '../shared/rules.js';
import { initPhysics } from '../shared/physics.js';
import { craftGrid, matchRecipe, quantity } from '../shared/crafting.js';
import { newWorkshop } from '../shared/workshop.js';
import { LocalExpedition } from '../shared/local-expedition.js';
import { copyWorld, importWorld, makeWorld, readWorld } from '../src/worlds.js';
import { drawSurvey, reveal } from '../src/survey.js';

before(async()=>{await initPhysics();});

test('world modes are independent and imports reject invalid records',()=>{
  const one=makeWorld('  South Garden  ','exploration','relaxed',3,'supplies');
  const two=copyWorld(one);
  assert.equal(locationChapter(one.progress),14);
  assert.ok(one.progress.workshop!.gear.includes('scanner'));
  assert.notEqual(one.id,two.id);
  two.progress.workshop!.bag.fiber=0;
  assert.equal(one.progress.workshop!.bag.fiber,10);
  assert.equal(readWorld(one)?.name,'South Garden');
  assert.notEqual(importWorld(JSON.stringify({format:'little-units-world-v1',world:one})).id,one.id);
  assert.throws(()=>importWorld(JSON.stringify({format:'garbage',world:one})));
  assert.throws(()=>importWorld(JSON.stringify({format:'little-units-world-v1',world:{...one,progress:{chapter:100}}})));
  assert.throws(()=>importWorld('x'.repeat(512001)));
  const unit=newPlayer();
  act(one.progress,unit,[unit],{kind:'travel',id:'18'});
  assert.equal(locationChapter(loadProgress(one.progress)),18);
  const story=newProgress();
  assert.match(act(story,unit,[unit],{kind:'travel',id:'28'}),/Finish/);
});

test('crafting recognizes mirrored shapes, shapeless ingredients and reserved stacks',()=>{
  assert.equal(matchRecipe('fa..',2)?.id,'wire');
  assert.equal(matchRecipe('aa.a',2)?.id,'gear');
  assert.equal(matchRecipe('acca',2),undefined);
  const save=newWorkshop();
  save.bag={alloy:6,fiber:6,circuit:2};
  assert.match(craftGrid(save,2,'af..:3,3,0,0',true,false,20),/6 × Copper wire/);
  assert.equal(quantity(save,'w'),6);
  assert.deepEqual(save.bag,{alloy:3,fiber:3,circuit:2});
  assert.match(craftGrid(save,3,'wcwfaf...',false,false,20),/workbench/);
  const snapshot=structuredClone(save);
  assert.match(craftGrid(save,2,'af..:3,3,3,0',true,false,20),/Invalid/);
  assert.deepEqual(save,snapshot);
  save.stock!.w=64;
  assert.match(craftGrid(save,2,'af..',false,false,20),/stack is full/);
  assert.deepEqual(save.bag,snapshot.bag);
});

test('two real authority members cannot spend the same last material or withdraw it twice',()=>{
  const p=loadProgress({chapter:18,workshop:{bag:{alloy:1,fiber:1},pieces:[{kind:'storage',col:0,row:0,turn:0}]}});
  const host={...newPlayer(),x:-15.6,z:-11.3};
  const guest={...newPlayer(),x:-15.7,z:-11.6};
  const units=[host,guest];
  const command={id:'one-2',kind:'craft-grid',choice:'af..:1,1,0,0'};
  assert.match(act(p,host,units,command),/Crafted/);
  assert.match(act(p,guest,units,command),/Not enough/);
  assert.equal(quantity(p.workshop!,'w'),2);
  assert.match(act(p,host,units,{id:'base-0-0',kind:'stash',choice:'w,2'}),/Stored/);
  assert.equal(quantity(p.workshop!,'w'),0);
  assert.match(act(p,guest,units,{id:'base-0-0',kind:'unstash',choice:'w,2'}),/Withdrew/);
  assert.match(act(p,host,units,{id:'base-0-0',kind:'unstash',choice:'w,2'}),/Not enough/);
  assert.equal(quantity(loadProgress(p).workshop!,'w'),2);
});

test('nearby expedition publishes readiness and a single authoritative craft result',()=>{
  const authority=new LocalExpedition(newProgress());
  try {
    authority.join('host');authority.join('guest');
    authority.handle('guest','ready',true,()=>{});
    const craft={id:'one-2',kind:'craft-grid',choice:'af..:1,1,0,0'};
    authority.handle('host','action',craft,()=>{});
    authority.handle('guest','action',craft,()=>{});
    assert.equal(authority.snapshot().players.guest.ready,true);
    assert.equal(quantity(authority.snapshot().progress.workshop!,'w'),2);
  }finally{authority.dispose();}
});

test('the survey map marks actual players and hides undiscovered stations',()=>{
  const p=newProgress();
  const player=newPlayer(),remote={...newPlayer(),x:2,z:7};
  const cells=new Set<number>();
  reveal(cells,player.x,player.z);
  const survey={chapter:20,progress:p,players:[player,remote],time:0,cells,filter:'all' as const,tracking:'',waypoint:[3,4] as const};
  const plan=drawSurvey(survey);
  assert.match(plan,/Your unit/);
  assert.match(plan,/Squad unit/);
  assert.match(plan,/PIP-07/);
  assert.doesNotMatch(plan,/Service hatch/);
  assert.match(plan,/M3 3.48/);
  assert.doesNotMatch(drawSurvey({...survey,filter:'resources'}),/PIP-07/);
});
