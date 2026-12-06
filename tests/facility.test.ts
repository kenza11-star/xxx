import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levelRooms, links, permissionList, room, rooms } from '../shared/facility/layout.js';
import { buildAll, buildLevel, corridorRects, roomAt, walkable } from '../shared/facility/geometry.js';
import { allNodes, canEnter, reachable, route } from '../shared/facility/nav.js';
import { isExplored, mapSvg, newFog, reveal } from '../shared/facility/map.js';
import { levelIds, MAP_HALF, nodeId } from '../shared/facility/types.js';
import type { LevelId, Permission } from '../shared/facility/types.js';

const all = new Set<Permission>(permissionList);
const inside = (x: number, z: number, r: readonly number[]) => x >= r[0]! && x <= r[2]! && z >= r[1]! && z <= r[3]!;

test('five levels and at least 25 distinct rooms with unique ids and names', () => {
  assert.equal(levelIds.length, 5);
  assert.ok(rooms.length >= 25);
  assert.equal(new Set(rooms.map(r => r.id)).size, rooms.length);
  assert.equal(new Set(rooms.map(r => r.name)).size, rooms.length);
  assert.deepEqual(rooms.map(r => r.index), rooms.map((_, i) => i + 1));
  for (const l of levelIds) assert.ok(levelRooms(l).length >= 1, l);
});

test('rooms stay within the 200 m map and never overlap on a level', () => {
  for (const r of rooms) for (const v of r.rect) assert.ok(Math.abs(v) <= MAP_HALF, r.id);
  for (const l of levelIds) {
    const rs = levelRooms(l);
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i]!.rect, b = rs[j]!.rect;
      assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `${rs[i]!.id} overlaps ${rs[j]!.id} on ${l}`);
    }
  }
});

test('every room has props, a purpose, and props lie inside the room', () => {
  for (const r of rooms) {
    assert.ok(r.purpose.length > 20, r.id);
    assert.ok(r.props.length >= 2, `${r.id} is nearly empty`);
    for (const p of r.props) assert.ok(inside(p.x, p.z, r.rect), `${r.id}:${p.kit} outside room`);
  }
});

test('corridors start and end on room edges and are axis aligned', () => {
  for (const l of links.filter(k => ['door', 'corridor', 'bridge', 'tunnel', 'secret'].includes(k.kind))) {
    const level = l.stops[0]!.level;
    const [a, b] = l.stops.map(s => room(s.room));
    corridorRects(l); // throws if not axis aligned
    assert.ok(inside(l.path[0]![0], l.path[0]![1], a!.rect), `${l.id} start`);
    const end = l.path[l.path.length - 1]!;
    assert.ok(inside(end[0], end[1], b!.rect), `${l.id} end`);
    assert.ok(walkable(level, l.path[0]![0], l.path[0]![1]) && walkable(level, end[0], end[1]), l.id);
  }
});

test('vertical links stand on walkable floor at every stop', () => {
  for (const l of links.filter(k => ['stairs', 'elevator', 'ladder'].includes(k.kind))) {
    const [x, z] = l.path[0]!;
    for (const s of l.stops) {
      const r = room(s.room);
      assert.ok(inside(x, z, r.rect), `${l.id} not inside ${s.room}`);
      assert.ok(walkable(s.level as LevelId, x, z), `${l.id} not walkable at ${s.level}`);
    }
  }
});

test('with every permission, every room except the sealed XIT6 chamber is reachable from the awakening chamber', () => {
  const seen = reachable(nodeId('awakening', 'L1'), all);
  for (const n of allNodes) {
    if (n.startsWith('xit6_access')) assert.ok(!seen.has(n), 'sealed chamber must stay closed in the Workshop');
    else assert.ok(seen.has(n), n + ' unreachable');
  }
  assert.ok(!canEnter(nodeId('xit6_access', 'B2'), all));
});

test('permissions gate areas: nothing deep is reachable at the start', () => {
  const none = new Set<Permission>();
  const seen = reachable(nodeId('awakening', 'L1'), none);
  for (const id of ['archive', 'research', 'server', 'security', 'maintenance', 'restricted', 'hidden']) {
    assert.ok(![...seen].some(n => n.startsWith(id + '@')), id + ' open without permission');
  }
  // the emergency stairs let the player reach the reactor with no power, avoiding a lift deadlock
  assert.ok(seen.has(nodeId('reactor', 'B1')));
  assert.deepEqual(route(nodeId('atrium', 'L1'), nodeId('reactor', 'B1'), none), ['st_service']);
});

test('lifts need power; unlockable shortcuts open shorter routes', () => {
  const none = new Set<Permission>(), powered = new Set<Permission>(['power']);
  const top = route(nodeId('atrium', 'L1'), nodeId('atrium', 'L3'), none)!;
  assert.ok(top.length === 2 && top.every(l => l.startsWith('st_')), 'stairs reach the gallery without power');
  assert.equal(route(nodeId('hangar', 'L1'), nodeId('storage', 'B1'), none)?.includes('lift_east') ?? false, false);
  assert.deepEqual(route(nodeId('hangar', 'L1'), nodeId('storage', 'B1'), powered), ['lift_east']);
  assert.deepEqual(route(nodeId('hangar', 'L1'), nodeId('storage', 'B1'), new Set<Permission>(['cargo'])), ['st_cargo']);
  assert.deepEqual(route(nodeId('assembly', 'L1'), nodeId('maintenance', 'B1'), new Set<Permission>(['maintenance'])), ['ld_maintenance']);
  assert.equal(route(nodeId('assembly', 'L1'), nodeId('maintenance', 'B1'), none), undefined);
});

test('generated geometry has floors, walls and door gaps for every room', () => {
  const g = buildAll();
  for (const l of levelIds) {
    const boxes = g[l];
    for (const r of levelRooms(l)) {
      assert.ok(boxes.some(b => b.room === r.id && b.kind === 'floor'), `${r.id} floor`);
      assert.ok(boxes.filter(b => b.room === r.id && b.kind === 'wall').length >= 4, `${r.id} walls`);
    }
    for (const b of boxes) { assert.ok(b.w > 0 && b.h > 0 && b.d > 0, 'degenerate box ' + b.kind); }
  }
  // door gap: no wall box blocks the atrium→awakening opening at (0,-34) on L1
  const blocking = buildLevel('L1').filter(b => b.kind === 'wall' && b.room === 'awakening' && Math.abs(b.z - -34) < 1 && Math.abs(0 - b.x) < b.w / 2);
  assert.equal(blocking.length, 0);
  assert.equal(roomAt('L2', 0, 0), undefined, 'atrium void is not floor on L2');
  assert.equal(roomAt('L1', 0, 0)?.id, 'atrium');
});

test('2D map is generated from real geometry, with fog, locks and markers', () => {
  const fog = newFog();
  const hidden = mapSvg({ level: 'L1', fog });
  assert.ok(!hidden.includes('data-room="awakening"') || hidden.includes('fill="#10161f"'));
  assert.ok(reveal(fog, 'L1', 0, -50) > 0);
  assert.ok(isExplored(fog, 'L1', 0, -50) && !isExplored(fog, 'L1', 80, 70));
  const svg = mapSvg({ level: 'L1', fog, markers: [{ kind: 'player', x: 0, z: -50, level: 'L1' }, { kind: 'mission', x: 5, z: 5, level: 'L2' }] });
  assert.ok(svg.includes('Robot Awakening Chamber'));
  assert.equal((svg.match(/data-marker="player"/g) ?? []).length, 1);
  assert.equal((svg.match(/data-marker="mission"/g) ?? []).length, 0, 'markers from other levels are filtered');
  const full = mapSvg({ level: 'B2', revealAll: true, grants: new Set<Permission>() });
  assert.ok(full.includes('🔒') && full.includes('Sealed XIT6 Access Chamber'));
  for (const l of levelIds) assert.ok(mapSvg({ level: l, revealAll: true }).includes('<svg'));
});
