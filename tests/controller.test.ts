import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ROBOT, cameraPose, nearbyLinks, propObstacles, rayDistance, spawn, stepAnim, stepBody, useLink } from '../shared/facility/controller.js';
import type { AnimState, Body, CollisionKit } from '../shared/facility/controller.js';
import { roomAt, walkable } from '../shared/facility/geometry.js';
import { levelY } from '../shared/facility/types.js';
import type { Permission } from '../shared/facility/types.js';

const kits = JSON.parse(readFileSync(new URL('../public/assets/kit/manifest.json', import.meta.url), 'utf8')) as CollisionKit;
const run = (b: Body, dx: number, dz: number, secs: number, obs = propObstacles(b.level, kits)) => { for (let i = 0; i < secs * 60; i++) b = stepBody(b, { dx, dz }, 1 / 60, obs); return b; };

test('the robot walks on floor, stops at room walls and slides along them', () => {
  const b0 = spawn('awakening', 'L1'); // z -68..-34, x -18..18
  const east = run({ ...b0, x: 0, z: -40 }, 1, 0, 10, []);
  assert.ok(east.x < 18 && east.x > 16, 'blocked by the east wall at x=18 (' + east.x + ')');
  const diag = run({ ...b0, x: 0, z: -40 }, 1, 1, 6, []);
  assert.ok(diag.x < 18 && diag.z < -34 && walkable('L1', diag.x, diag.z));
  assert.equal(roomAt('L1', diag.x, diag.z)?.id, 'awakening');
});
test('walls have real door gaps: the robot can pass from the atrium into the awakening chamber but not through a wall', () => {
  const through = run({ ...spawn('atrium', 'L1'), x: 0, z: -20 }, 0, -1, 8, []);
  assert.ok(through.z < -36, 'walked through the door gap to z=' + through.z);
  const wall = run({ ...spawn('atrium', 'L1'), x: -10, z: -20 }, 0, -1, 4, []);
  assert.ok(wall.z > -24.5, 'stopped by the solid wall at z=-24 (' + wall.z + ')');
});
test('props block movement using the kit collision boxes', () => {
  const obs = propObstacles('L1', kits); assert.ok(obs.length > 20);
  const free = run({ ...spawn('atrium', 'L1'), x: -5, z: 0.5 }, 1, 0, 3, []);
  const blockedBy = run({ ...spawn('atrium', 'L1'), x: -5, z: 0.5 }, 1, 0, 3, obs);
  assert.ok(blockedBy.x < free.x, 'hologram globe base stops the robot at x=' + blockedBy.x);
});
test('gravity and jumping: leaves the ground, peaks, lands exactly on the level floor', () => {
  let b = spawn('atrium', 'L2'); b = { ...b, x: 20, z: 0 }; assert.equal(b.y, levelY.L2);
  let peak = b.y; b = stepBody(b, { dx: 0, dz: 0, jump: true }, 1 / 60); assert.equal(b.grounded, false);
  for (let i = 0; i < 120; i++) { b = stepBody(b, { dx: 0, dz: 0 }, 1 / 60); peak = Math.max(peak, b.y); }
  assert.ok(peak - levelY.L2 > 0.5 && peak - levelY.L2 < 1.2); assert.ok(b.grounded && b.y === levelY.L2);
});
test('the gallery ring is solid floor but the atrium void is not walkable on upper levels', () => {
  assert.ok(walkable('L2', 20, 0) && !walkable('L2', 0, 0) && walkable('L1', 0, 0));
  const edge = run({ ...spawn('atrium', 'L2'), x: 20, z: 0 }, -1, 0, 5, []); assert.ok(edge.x >= 14, 'stops at the void edge (' + edge.x + ')');
});
test('stairs, ladders and lifts move the body between levels only when permitted', () => {
  const none = new Set<Permission>(); const power = new Set<Permission>(['power']);
  const atStairs = { ...spawn('atrium', 'L1'), x: -17, z: 8 };
  assert.ok(nearbyLinks(atStairs, none).some(l => l.id === 'st_atrium_12' && l.usable));
  const up = useLink(atStairs, 'st_atrium_12', 'L2', none)!; assert.ok(up && up.level === 'L2' && up.y === 6 && walkable('L2', up.x, up.z));
  const lift = { ...spawn('atrium', 'L1'), x: 18, z: -18 };
  assert.equal(useLink(lift, 'lift_main', 'L3', none), undefined, 'lift needs power');
  assert.equal(useLink(lift, 'lift_main', 'L3', power)?.level, 'L3');
  assert.equal(useLink({ ...lift, x: 0, z: 0 }, 'lift_main', 'L3', power), undefined, 'too far from the lift');
  assert.equal(useLink({ ...spawn('assembly', 'L1'), x: -70, z: 10 }, 'ld_maintenance', 'B1', new Set<Permission>(['maintenance'])), undefined, 'must stand at the ladder');
});
test('animation state machine follows movement, jumping, landing and interaction', () => {
  let a: AnimState = { anim: 'idle', t: 0 }; let b = spawn('atrium', 'L1');
  const tick = (bb: Body, inter = false) => { a = stepAnim(a, bb, 1 / 60, inter); return a.anim; };
  assert.equal(tick(b), 'idle'); assert.equal(tick({ ...b, speed: 2 }), 'walk'); assert.equal(tick({ ...b, speed: 4.6 }), 'run');
  assert.equal(tick({ ...b, grounded: false, vy: 3 }), 'jump'); assert.equal(tick({ ...b, grounded: false, vy: -3 }), 'fall');
  assert.equal(tick(b), 'land'); for (let i = 0; i < 12; i++) tick(b); assert.equal(a.anim, 'idle');
  assert.equal(tick(b, true), 'interact'); for (let i = 0; i < 20; i++) tick({ ...b, speed: 2 }); assert.equal(a.anim, 'interact', 'interact holds for its duration'); for (let i = 0; i < 30; i++) tick(b); assert.equal(a.anim, 'idle');
});
test('cameras: third-person is pushed in by walls, first/top/iso/free poses are well formed', () => {
  const b = { ...spawn('awakening', 'L1'), x: 0, z: -36 }; // 2 m from the south wall's door line
  const open = cameraPose('third', { ...b, z: -50 }, { yaw: 0, pitch: 0.3, dist: 3.2 }); const dOpen = Math.hypot(open.pos[0], open.pos[2] + 50);
  const tight = cameraPose('third', { ...b, x: 10, z: -66.5 }, { yaw: Math.PI, pitch: 0.1, dist: 3.2 }); // camera sits behind, toward the south... wall at z=-68 is behind when facing -z? yaw PI looks toward -z, camera goes +z
  assert.ok(dOpen > 2.9);
  const wallBehind = cameraPose('third', { ...b, x: 10, z: -66.5 }, { yaw: 0, pitch: 0.1, dist: 3.2 }); // facing +z, camera backs toward z=-68 wall
  assert.ok(Math.hypot(wallBehind.pos[0] - 10, wallBehind.pos[2] + 66.5) < 1.3, 'camera pulled in before the wall'); assert.ok(wallBehind.pos[2] > -68, 'camera stays inside the room'); void tight;
  const first = cameraPose('first', b, { yaw: 0, pitch: 0 }); assert.ok(Math.abs(first.pos[1] - (b.y + ROBOT.eye)) < 1e-9 && first.target[2] > first.pos[2]);
  assert.ok(cameraPose('top', b, { yaw: 0, pitch: 0 }).pos[1] > b.y + 20); assert.ok(cameraPose('iso', b, { yaw: 0, pitch: 0 }).fov < 40);
  assert.deepEqual(cameraPose('free', b, { yaw: 0, pitch: 0, free: [1, 2, 3] }).pos, [1, 2, 3]);
  assert.ok(rayDistance('L1', [0, 1, -50], [1, 0, 0], 100) > 17 && rayDistance('L1', [0, 1, -50], [1, 0, 0], 100) < 19);
});
