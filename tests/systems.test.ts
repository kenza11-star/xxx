import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { adaptScale, instanceBatches, streamPlan, tiers, triangleCost, visibleNodes } from '../shared/facility/stream.js';
import type { KitStats } from '../shared/facility/stream.js';
import { decodeSave, encodeSave } from '../shared/facility/save.js';
import { newFog, reveal } from '../shared/facility/map.js';
import { initialState, step } from '../shared/facility/missions.js';
import { MAX_PLAYERS, Session } from '../shared/facility/sync.js';
import { reactorBoard, solve, toggle } from '../shared/facility/power.js';
import { nodeId } from '../shared/facility/types.js';
import type { Permission } from '../shared/facility/types.js';
import { allNodes } from '../shared/facility/nav.js';

const none = new Set<Permission>();
test('portal culling streams only nearby rooms, deeper on higher tiers, and keeps the atrium void whole', () => {
  const from = nodeId('awakening', 'L1');
  const d1 = visibleNodes(from, none, 1), d3 = visibleNodes(from, none, 3);
  assert.ok(d1.size < d3.size && d3.size < allNodes.length);
  assert.ok(visibleNodes(nodeId('atrium', 'L1'), none, 1).has(nodeId('atrium', 'L3')));
  assert.ok(!d1.has(nodeId('hidden', 'B2')) && !d1.has(nodeId('server', 'L2')));
  const plan = streamPlan(d1, d3); assert.ok(plan.load.length === d3.size - d1.size && plan.unload.length === 0);
});
test('instancing groups every prop by kit and the streamed set stays inside each tier budget (real kit triangle counts)', () => {
  const stats = JSON.parse(readFileSync(new URL('../public/assets/kit/manifest.json', import.meta.url), 'utf8')) as KitStats;
  const batches = instanceBatches(new Set(allNodes));
  assert.equal(new Set(batches.map(b => b.kit)).size, batches.length);
  assert.ok(batches.find(b => b.kit === 'terminal_desk')!.transforms.length / 4 > 10);
  const spawn = nodeId('atrium', 'L1');
  for (const t of Object.values(tiers)) {
    const near = triangleCost(instanceBatches(visibleNodes(spawn, new Set<Permission>(['power', 'research']), t.portalDepth)), stats);
    // kits without a model are reported, not silently dropped
    assert.ok(near.missing.length === 0 && near.total > 0, t.id);
    assert.ok(near.total <= t.maxTriangles, `${t.id}: ${near.total} > ${t.maxTriangles}`);
  }
  assert.ok(tiers.low.maxTriangles < tiers.medium.maxTriangles && tiers.medium.maxTriangles < tiers.high.maxTriangles && tiers.high.maxTriangles < tiers.ultra.maxTriangles);
});
test('adaptive resolution lowers scale when slow, raises it when fast, within bounds', () => {
  assert.ok(adaptScale(1, 50) < 1); assert.ok(adaptScale(0.6, 20) > 0.6); assert.equal(adaptScale(0.5, 90), 0.5); assert.equal(adaptScale(1, 10), 1); assert.equal(adaptScale(0.8, 33), 0.8);
});

test('save/load round-trips campaign, fog and seed; tampering and unknown ids are rejected', () => {
  let s = initialState(); s = step(s, { type: 'do', kind: 'interact', target: 'awaken_pod' }).state; s = step(s, { type: 'do', kind: 'solve', target: 'boot_sequence' }).state;
  const fog = newFog(); reveal(fog, 'L1', 0, -50); const text = encodeSave(s, fog, 42);
  const d = decodeSave(text); assert.ok(d.ok); if (d.ok) { assert.deepEqual(d.campaign, s); assert.deepEqual([...d.fog.L1].sort((a, b) => a - b), [...fog.L1].sort((a, b) => a - b)); assert.equal(d.seed, 42); }
  const bad = (f: (o: any) => void) => { const o = JSON.parse(text); f(o); return decodeSave(JSON.stringify(o)); };
  assert.equal(bad(o => { o.campaign.items.a = 9999; }).ok, false, 'checksum catches edits');
  assert.equal(decodeSave('{').ok, false);
  // forged but checksummed saves are still rejected on content
  const forge = (f: (c: any) => void) => { const c = JSON.parse(JSON.stringify(s)); f(c); return decodeSave(encodeSave(c, fog, 1)); };
  assert.deepEqual(forge(c => { c.done.push('nope'); }), { ok: false, error: 'unknown mission' });
  assert.deepEqual(forge(c => { c.granted.push('godmode'); }), { ok: false, error: 'unknown permission' });
  assert.deepEqual(forge(c => { c.position = 'void@L9'; }), { ok: false, error: 'unknown position' });
  assert.deepEqual(forge(c => { c.items.a = -1; }), { ok: false, error: 'bad item count' });
});

test('co-op session: shared mission state, independent positions, authoritative validation', () => {
  const s = new Session('t'); const a = s.join('Kynza'); const b = s.join('Astra'); assert.ok(a.ok && b.ok); if (!a.ok || !b.ok) return;
  const A = a.player.id, B = b.player.id;
  assert.ok(s.submit(A, { type: 'do', kind: 'interact', target: 'awaken_pod' }).ok);
  assert.equal(s.submit(B, { type: 'do', kind: 'solve', target: 'boot_sequence' }).ok, true, 'either player can progress the shared mission');
  assert.equal(s.submit(B, { type: 'move', to: nodeId('archive', 'L2') }).ok, false, 'route validation');
  assert.ok(s.submit(A, { type: 'move', to: nodeId('atrium', 'L1') }).ok);
  assert.notEqual(s.players.get(A)!.node, s.players.get(B)!.node, 'positions are per player');
  assert.ok(s.campaign.done.includes('awakening') && s.campaign.active === 'first_contact');
  assert.equal(s.submit('ghost', { type: 'move', to: nodeId('atrium', 'L1') }).ok, false);
});
test('breaker board is shared: the core restart is refused until the board is solved, and only in the reactor room', () => {
  const s = new Session('t'); const p = (s.join('A') as any).player.id as string; const run = (e: any) => s.submit(p, e);
  run({ type: 'do', kind: 'interact', target: 'awaken_pod' }); run({ type: 'do', kind: 'solve', target: 'boot_sequence' }); run({ type: 'move', to: nodeId('atrium', 'L1' ) });
  run({ type: 'move', to: nodeId('repair', 'L1') }); run({ type: 'do', kind: 'talk', target: 'tix' }); assert.equal(s.campaign.active, 'emergency_power');
  assert.equal(run({ type: 'breaker', index: 0 }).reason, 'wrong room');
  run({ type: 'move', to: nodeId('reactor', 'B1') }); assert.equal(s.campaign.active, 'emergency_power');
  assert.equal(run({ type: 'do', kind: 'solve', target: 'power_board' }).reason, 'board not solved');
  for (const i of solve(reactorBoard)!) assert.ok(run({ type: 'breaker', index: i }).ok);
  assert.ok(run({ type: 'do', kind: 'solve', target: 'power_board' }).ok && run({ type: 'do', kind: 'interact', target: 'core_restart' }).ok);
  assert.ok(s.campaign.granted.includes('power') && s.openLinks().includes('lift_main'), 'lifts open for everyone once power returns');
  assert.equal(run({ type: 'breaker', index: 99 }).reason, 'bad breaker'); void toggle;
});
test('reconnection restores the slot with a token and replays missed events; session caps at four players', () => {
  const s = new Session('t'); const a = (s.join('A') as any).player; const b = (s.join('B') as any).player;
  s.leave(b.id); assert.equal(s.submit(b.id, { type: 'do', kind: 'interact', target: 'awaken_pod' }).ok, false, 'disconnected players cannot act');
  s.submit(a.id, { type: 'do', kind: 'interact', target: 'awaken_pod' });
  assert.equal(s.join('X', 'wrong').ok, false);
  const r = s.join('B', b.token); assert.ok(r.ok && r.ok && (r as any).player.id === b.id);
  const sync = s.resync(b.id); assert.equal(sync.missed.length, 1); assert.equal(sync.players.length, 2);
  s.join('C'); s.join('D'); assert.equal(s.join('E').ok, false); assert.equal(s.players.size, MAX_PLAYERS);
});
