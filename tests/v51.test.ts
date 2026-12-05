import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { callsign, readStyle } from '../shared/appearance.js';
import { act, liveStations, newExpedition, newPlayer, newProgress } from '../shared/rules.js';

test('the supplied robot and workshop GLBs match their source inventory',()=>{
  const root='public/assets/';
  const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
  const robot=readFileSync(root+'robot_reference.glb');
  assert.equal(sha(robot),'2d025b78c83f59003bf84103010d56d71894ed8282a251dbe76c7918ad4153fa');
  const bin=(bytes:Buffer)=>JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  const scene=bin(robot);
  assert.deepEqual(scene.animations.map((item:{name:string})=>item.name),['Idle','Blink','Head Tilt']);
  assert.ok(scene.nodes.some((node:{name:string})=>node.name==='Head shell'));
  const assets=JSON.parse(readFileSync(root+'workshop/manifest.json','utf8')) as Record<string,[string,string,number,[string,string,number]]>;
  for(const [source,digest,length,low] of Object.values(assets))for(const [file,hash,size] of [[source,digest,length] as const,low]){
    const bytes=readFileSync(root+'workshop/'+file),asset=bin(bytes);
    assert.equal(sha(bytes),hash);
    assert.equal(bytes.length,size);
    assert.ok(asset.meshes?.length>0);
    assert.ok(asset.images.every((image:{bufferView?:number})=>typeof image.bufferView==='number'));
    assert.ok(asset.materials.some((m:{normalTexture?:unknown})=>!!m.normalTexture));
  }
});

test('calibration drawer reveals rewards only after magnet interaction',()=>{
  const progress=newProgress(),unit={...newPlayer(),x:11.6,y:3.75,z:1.55};
  assert.ok(!liveStations(progress).some(site=>site.id==='bench-cache'));
  assert.match(act(progress,unit,[unit],{id:'bench-cache',kind:'collect'}),/Move closer/);
  assert.match(act(progress,unit,[unit],{id:'bench-latch',kind:'magnet'}),/slides open/);
  assert.ok(liveStations(progress).some(site=>site.id==='bench-cache'));
  const material=progress.workshop!.bag.circuit;
  assert.match(act(progress,unit,[unit],{id:'bench-cache',kind:'collect'}),/spare circuits/);
  assert.equal(progress.workshop!.bag.circuit,material+2);
  act(progress,unit,[unit],{id:'bench-cache',kind:'collect'});
  assert.equal(progress.workshop!.bag.circuit,material+2);
  assert.equal(progress.chapter,20);
});

test('room appearances reject unbounded or mistyped customization values',()=>{
  assert.deepEqual(readStyle({shell:2,coating:1,badge:2}),{shell:2,coating:1,badge:2});
  assert.deepEqual(readStyle({shell:'2',coating:40,badge:NaN}),{shell:0,coating:0,badge:0});
});


test('co-op starting missions validate the district, difficulty, and player name',()=>{
  assert.equal(newExpedition('mechanical','hard',4).chapter,13);
  const free=newExpedition('free','relaxed',3);
  assert.equal(free.chapter,14);
  assert.equal(free.field?.difficulty,'relaxed');
  assert.ok(free.workshop?.gear.includes('scanner'));
  assert.equal(newExpedition('free','invalid',999).chapter,19);
  assert.equal(newExpedition('invalid',null,-1).chapter,20);
  assert.equal(callsign(' <b>ÉCHO-07</b> '),'bÉCHO-07b');
  assert.equal(callsign('x'.repeat(100)).length,20);
});
