import assert from 'node:assert/strict';
import { test } from 'node:test';
import { craftGrid } from '../shared/crafting.js';
import type { WorkshopSave } from '../shared/workshop.js';
import { allScriptLines, direct, newDirector, scriptTriggers } from '../shared/facility/director.js';
import type { Effect, Trigger } from '../shared/facility/director.js';
import { room } from '../shared/facility/layout.js';
import { effective, initialState, missionById, missions, step } from '../shared/facility/missions.js';
import type { CampaignState, Objective } from '../shared/facility/missions.js';
import { reachable } from '../shared/facility/nav.js';
import { evaluate, reactorBoard, solve, toggle } from '../shared/facility/power.js';
import { nodeId } from '../shared/facility/types.js';

const home = (id: string) => nodeId(id, room(id).levels[0]!);

/** Plays the whole campaign as a single player, using only accepted events. */
function playthrough(includeOptional: boolean) {
  let s: CampaignState = initialState(); const visited = new Set<string>(); const events: string[] = []; const missionPower: Record<string, boolean> = {};
  const apply = (ev: Parameters<typeof step>[1]) => { const r = step(s, ev); assert.ok(r.ok, `${JSON.stringify(ev)} rejected: ${r.reason} (active ${s.active} @ ${s.position})`); s = r.state; events.push(...r.events); };
  let guard = 0;
  while (s.active && guard++ < 200) {
    const m = missionById.get(s.active)!; missionPower[m.id] = effective(s).has('power');
    const todo = (ob: Objective) => (includeOptional || !ob.optional) && (s.progress[`${m.id}.${ob.id}`] ?? 0) < (ob.count ?? 1);
    const ob = [...m.objectives.filter(todo)].sort((a, b) => Number(!!b.optional) - Number(!!a.optional))[0]; if (!ob) throw new Error('mission stuck: ' + m.id);
    if (s.position.split('@')[0] !== ob.room) { apply({ type: 'move', to: home(ob.room) }); visited.add(ob.room); if (ob.kind === 'enter') continue; }
    if (ob.kind !== 'enter') apply({ type: 'do', kind: ob.kind, target: ob.target, n: ob.count ?? 1 });
  }
  return { s, visited, events, missionPower };
}

test('the whole campaign is completable by one player, in order, without ever entering the sealed XIT6 chamber', () => {
  const { s, visited, events } = playthrough(false);
  assert.equal(s.done.length, 12);
  assert.deepEqual(s.done, missions.map(m => m.id));
  assert.equal(s.active, null);
  assert.ok(s.worlds.includes('backyard'), 'next map unlocked');
  assert.ok(!visited.has('xit6_access'), 'sealed chamber stays closed');
  for (const p of ['power', 'archive', 'badge', 'research', 'maintenance', 'security', 'hidden', 'restricted', 'cargo'] as const) assert.ok(s.granted.includes(p), p);
  assert.ok(events.includes('mission:beyond:complete'));
});

test('optional objectives pay out and the full run still completes', () => {
  const { s } = playthrough(true);
  assert.equal(s.done.length, 12);
  assert.ok((s.items.e ?? 0) >= 1 && (s.items.c ?? 0) >= 1);
});

test('lockdown removes power while active; every node is still reachable on foot; power returns afterwards', () => {
  const { missionPower, s } = playthrough(false);
  assert.equal(missionPower.facility_lockdown, false);
  assert.equal(missionPower.beyond, true);
  const lock = new Set(s.granted.filter(p => p !== 'power'));
  const seen = reachable(nodeId('atrium', 'L1'), lock);
  for (const id of ['reactor', 'server', 'mission']) assert.ok([...seen].some(n => n.startsWith(id + '@')), id);
});

test('the reducer rejects out-of-order, wrong-room and unreachable events without changing state', () => {
  const s0 = initialState();
  assert.equal(step(s0, { type: 'move', to: nodeId('archive', 'L2') }).ok, false);
  assert.equal(step(s0, { type: 'do', kind: 'interact', target: 'awaken_pod' }).ok, true);
  const wrongRoom = step({ ...s0, position: nodeId('atrium', 'L1') }, { type: 'do', kind: 'interact', target: 'awaken_pod' });
  assert.equal(wrongRoom.reason, 'wrong room');
  assert.equal(step(s0, { type: 'do', kind: 'solve', target: 'boot_sequence' }).reason, 'objective locked');
  assert.equal(step(s0, { type: 'do', kind: 'solve', target: 'nonsense' }).reason, 'not an open objective');
  const frozen = JSON.stringify(s0); step(s0, { type: 'move', to: nodeId('hidden', 'B2') }); assert.equal(JSON.stringify(s0), frozen, 'input state is never mutated');
});

test('every mission has objectives, a co-op alternative and valid rooms; mandatory ones are single-player', () => {
  assert.equal(missions.length, 12);
  assert.deepEqual(missions.map(m => m.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const m of missions) {
    assert.ok(m.coop.length > 15 && m.objectives.some(o => !o.optional), m.id);
    for (const o of m.objectives) room(o.room);
  }
});

test('Assembly Protocol materials are enough to craft the required items with the real crafting engine', () => {
  const give = missionById.get('assembly_protocol')!.objectives[0]!.give!;
  const save = { bag: { alloy: give.a!, fiber: give.f!, circuit: give.c! }, gear: [], pieces: [], stored: 0, expanded: false, access: 'host', finish: 0, paint: 0, goals: 0 } as unknown as WorkshopSave;
  assert.match(craftGrid(save, 2, 'af..', false, false, 1), /^Crafted/);
  assert.match(craftGrid(save, 2, 'af..', false, false, 1), /^Crafted/);
  assert.match(craftGrid(save, 3, 'wcwfaf...', false, true, 1), /Logic board/);
  assert.match(craftGrid(save, 2, 'wafc', false, false, 1), /Energy cell/);
});

test('power puzzle starts unsolved, is solvable, and overload trips the board', () => {
  const start = evaluate(reactorBoard, reactorBoard.start);
  assert.equal(start.solved, false);
  const flips = solve(reactorBoard)!;
  assert.ok(flips && flips.length > 0 && flips.length <= reactorBoard.breakers.length);
  let state = [...reactorBoard.start]; for (const i of flips) state = toggle(state, i);
  const done = evaluate(reactorBoard, state);
  assert.ok(done.solved && !done.overload && done.draw <= reactorBoard.capacity);
  const all = evaluate(reactorBoard, reactorBoard.breakers.map(() => true));
  assert.ok(all.overload && all.powered.length === 0, 'every load at once exceeds capacity');
});

const trigStream = (): Trigger[] => [
  { type: 'missionStart', mission: 'awakening' }, { type: 'roomFirst', room: 'archive' }, ...Array.from({ length: 400 }, (_, i): Trigger => ({ type: 'step', count: i + 1 })),
];
const run = (seed: number) => { let d = newDirector(seed); const fx: Effect[] = []; for (const t of trigStream()) { const r = direct(d, t); d = r.state; fx.push(...r.effects); } return { d, fx }; };

test('XIT6 director is deterministic per seed, varies across seeds and never starts a boss encounter', () => {
  assert.deepEqual(run(7).fx, run(7).fx);
  assert.ok(run(7).fx.some(e => e.type === 'anomaly'), 'ambient anomalies occur');
  assert.notDeepEqual(run(7).fx, run(8).fx);
  for (const seed of [1, 2, 3]) assert.equal(run(seed).d.bossEncounter, false);
});

test('XIT6 stays unnamed in broadcasts until the Unknown Authority chapter', () => {
  const early = new Set(['wake', 'contact', 'blackout', 'power', 'arch', 'restricted', 'neural']);
  const trig = scriptTriggers(); const lines = allScriptLines();
  for (const l of lines.filter(x => x.speaker === 'XIT6')) {
    const t = trig.find(s => s.id === l.id || s.id === l.id.replace(/^lock$/, 'lockdown'))?.on;
    assert.ok(t, 'trigger for ' + l.id);
  }
  for (const l of lines) if (l.channel !== 'record' && early.has(l.id)) { assert.notEqual(l.speaker, 'XIT6'); assert.ok(!/XIT6/i.test(l.text), l.id); }
  // the first XIT6-voiced line is triggered by entering the Restricted Laboratory, which opens only after mission 9
  const first = trig.find(s => s.id === 'authority')!.on; assert.deepEqual(first, { type: 'roomFirst', room: 'restricted' });
  assert.equal(room('restricted').access, 'restricted');
  assert.ok(lines.every(l => !/boss|final fight|defeat/i.test(l.text)));
});

test('lockdown effect toggles on mission start and off on completion; each script fires once', () => {
  let d = newDirector(1); let r = direct(d, { type: 'missionStart', mission: 'facility_lockdown' }); d = r.state;
  assert.ok(d.lockdown && r.effects.some(e => e.type === 'lockdown' && e.on));
  r = direct(d, { type: 'missionStart', mission: 'facility_lockdown' }); assert.equal(r.effects.length, 0);
  r = direct(r.state, { type: 'missionDone', mission: 'facility_lockdown' }); assert.equal(r.state.lockdown, false);
});
