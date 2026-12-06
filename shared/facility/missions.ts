import { route } from './nav.js';
import { nodeId } from './types.js';
import type { NodeId, Permission } from './types.js';
import { room } from './layout.js';

export type ObjectiveKind = 'enter' | 'interact' | 'talk' | 'solve' | 'craft' | 'collect';
export interface Objective {
  id: string; kind: ObjectiveKind; target: string; room: string; text: string;
  count?: number; optional?: boolean; /** permission granted when this objective completes */ grant?: Permission[];
  /** items handed to the player on completion */ give?: Record<string, number>;
}
export interface Mission {
  id: string; n: number; title: string; brief: string; objectives: readonly Objective[];
  /** permissions granted on completion */ grants?: readonly Permission[];
  /** permissions removed while the mission is active (lockdown) */ suppress?: readonly Permission[];
  reward?: Record<string, number>; unlocksWorld?: string; coop: string; secret?: string; /** objectives may be finished in any order */ unordered?: boolean;
}
const o = (id: string, kind: ObjectiveKind, target: string, roomId: string, text: string, x: Partial<Objective> = {}): Objective => ({ id, kind, target, room: roomId, text, ...x });

export const missions: readonly Mission[] = [
  { id: 'awakening', n: 1, title: 'Awakening', brief: 'Power up the dormant unit and leave the chamber.',
    objectives: [o('pod', 'interact', 'awaken_pod', 'awakening', 'Activate the charging pod'), o('boot', 'solve', 'boot_sequence', 'awakening', 'Answer the boot terminal'), o('exit', 'enter', 'atrium', 'atrium', 'Walk into the atrium')],
    coop: 'A second player can hold the pod latch while the first runs the boot terminal.' },
  { id: 'first_contact', n: 2, title: 'First Contact', brief: 'A signal is coming from the Repair Station.',
    objectives: [o('go', 'enter', 'repair', 'repair', 'Find the Repair Station'), o('talk', 'talk', 'tix', 'repair', 'Talk to the other unit'),
      o('cell', 'collect', 'e', 'repair', 'Pick up the spare energy cell', { optional: true, give: { e: 1 } })],
    reward: { f: 2 }, coop: 'Both players can speak to the unit; the reward is shared.' },
  { id: 'emergency_power', n: 3, title: 'Emergency Power', brief: 'Use the service stairs to reach the reactor and reroute power.',
    objectives: [o('go', 'enter', 'reactor', 'reactor', 'Descend to the Energy Reactor'), o('board', 'solve', 'power_board', 'reactor', 'Reroute the breaker board'), o('restart', 'interact', 'core_restart', 'reactor', 'Restart the core')],
    grants: ['power'], reward: { a: 2 }, coop: 'Two breaker panels can be held by two players at once; alone, the latch lever holds the first one.' },
  { id: 'code_archive', n: 4, title: 'Code Archive', brief: 'The archive terminals teach the first programs.',
    objectives: [o('go', 'enter', 'archive', 'archive', 'Reach the Programming Archive'), o('l1', 'solve', 'lesson_hello', 'archive', 'Finish Lesson 1: output'),
      o('l2', 'solve', 'lesson_loop', 'archive', 'Finish Lesson 2: loops'), o('d1', 'solve', 'debug_counter', 'archive', 'Debug the counter program'),
      o('adv', 'solve', 'algo_fibonacci', 'archive', 'Optional: Fibonacci', { optional: true, give: { c: 1 } })],
    grants: ['archive'], coop: 'Lessons can be solved by either player; debugging can be split into read and fix.' },
  { id: 'assembly_protocol', n: 5, title: 'Assembly Protocol', brief: 'Smelt scrap, then craft a Logic board and Energy cell at the workbench.',
    objectives: [o('go', 'interact', 'smelter', 'processing', 'Run the smelter in Material Processing', { give: { a: 4, f: 5, c: 2 } }),
      o('cell', 'craft', 'cell', 'crafting', 'Craft an Energy cell'), o('board', 'craft', 'board', 'crafting', 'Craft a Logic board at the workbench')],
    grants: ['badge'], coop: 'Players can pool materials in a shared storage container.' },
  { id: 'restricted_access', n: 6, title: 'Restricted Access', brief: 'Configure the circuit lock to open the research sector.',
    objectives: [o('circuit', 'solve', 'circuit_lock', 'electronics', 'Configure the circuit lock', { grant: ['research', 'maintenance'] }),
      o('go', 'enter', 'research', 'research', 'Enter the Research Laboratory'), o('sample', 'collect', 'sample', 'research', 'Collect the spectrum sample', { give: { w: 2 } })],
    coop: 'One player sets the gates, the other watches the live truth table.' },
  { id: 'missing_units', n: 7, title: 'Missing Units', brief: 'Three units have not reported in.',
    objectives: [o('a', 'talk', 'unit_a', 'robotics', 'Find the unit in the Robotics Laboratory'), o('b', 'talk', 'unit_b', 'botanical', 'Find the unit in the Botanical Laboratory'),
      o('c', 'talk', 'unit_c', 'maintenance', 'Find the unit in Underground Maintenance')],
    reward: { g: 2 }, coop: 'Players can search different levels in parallel.', secret: 'A fourth, silent unit hides behind the greenhouse planters.' },
  { id: 'neural_experiment', n: 8, title: 'Neural Experiment', brief: 'Abnormal readings come from the Experiment Chamber.',
    objectives: [o('go', 'enter', 'experiment', 'experiment', 'Enter the Experiment Chamber'), o('scan', 'solve', 'scan_anomaly', 'experiment', 'Debug the scanner script'), o('rig', 'interact', 'neural_rig', 'experiment', 'Shut down the neural rig')],
    grants: ['security'], coop: 'One player reads the rig, the other edits the script.' },
  { id: 'hidden_archive', n: 9, title: 'Hidden Archive', brief: 'Security logs mention a room that is not on any plan.',
    objectives: [o('logs', 'interact', 'door_logs', 'security', 'Read the door logs', { grant: ['hidden'] }), o('go', 'enter', 'hidden', 'hidden', 'Find the Hidden Archive'),
      o('rec', 'interact', 'record', 'hidden', 'Read the three recovered records', { count: 3 })],
    grants: ['restricted'], reward: { b: 1 }, coop: 'Records can be read by either player; each read counts for the team.' },
  { id: 'unknown_authority', n: 10, title: 'Unknown Authority', brief: 'Something is answering through the facility systems.',
    objectives: [o('go', 'enter', 'restricted', 'restricted', 'Enter the Restricted Laboratory'), o('trace', 'interact', 'hologram_trace', 'restricted', 'Follow the signal trace'),
      o('window', 'interact', 'sealed_window', 'restricted', 'Look through the sealed viewing window', { optional: true })],
    grants: ['cargo'], coop: 'Both players see the hologram; either can answer.' },
  { id: 'facility_lockdown', n: 11, title: 'Facility Lockdown', brief: 'Power is cut. Restore three critical nodes on foot.',
    objectives: [o('r', 'interact', 'node_reactor', 'reactor', 'Restore the reactor node'), o('s', 'interact', 'node_server', 'server', 'Restore the server node'), o('m', 'interact', 'node_mission', 'mission', 'Restore the mission control node')],
    suppress: ['power'], grants: ['power'], unordered: true, coop: 'Each node can be restored by a different player at the same time.' },
  { id: 'beyond', n: 12, title: 'Beyond the Workshop', brief: 'The transit gate in the Hangar is ready.',
    objectives: [o('go', 'enter', 'hangar', 'hangar', 'Reach the Multiplayer Hangar'), o('gate', 'interact', 'transit_gate', 'hangar', 'Activate the transit gate')],
    unlocksWorld: 'backyard', coop: 'The gate accepts a single player or a full squad.' },
];
export const missionById = new Map(missions.map(m => [m.id, m]));

export interface CampaignState {
  active: string | null; done: string[]; progress: Record<string, number>; granted: Permission[]; suppressed: Permission[];
  position: NodeId; items: Record<string, number>; worlds: string[]; log: string[];
}
export const initialState = (): CampaignState => ({ active: 'awakening', done: [], progress: {}, granted: [], suppressed: [], position: nodeId('awakening', 'L1'), items: {}, worlds: ['workshop'], log: [] });
export const effective = (s: CampaignState): Set<Permission> => new Set(s.granted.filter(p => !s.suppressed.includes(p)));

export type CampaignEvent =
  | { type: 'move'; to: NodeId }
  | { type: 'do'; kind: Exclude<ObjectiveKind, 'enter'>; target: string; n?: number };
export interface Outcome { state: CampaignState; ok: boolean; reason?: string; events: string[] }

const key = (m: Mission, ob: Objective) => `${m.id}.${ob.id}`;
const need = (ob: Objective) => ob.count ?? 1;
export const objectiveDone = (s: CampaignState, m: Mission, ob: Objective) => (s.progress[key(m, ob)] ?? 0) >= need(ob);
export const missionComplete = (s: CampaignState, m: Mission) => m.objectives.filter(ob => !ob.optional).every(ob => objectiveDone(s, m, ob));

function finishObjective(s: CampaignState, m: Mission, ob: Objective, events: string[]) {
  for (const g of ob.grant ?? []) if (!s.granted.includes(g)) { s.granted.push(g); events.push('grant:' + g); }
  for (const [k, v] of Object.entries(ob.give ?? {})) s.items[k] = (s.items[k] ?? 0) + v;
  events.push('objective:' + key(m, ob));
}
function maybeComplete(s: CampaignState, m: Mission, events: string[]) {
  if (!missionComplete(s, m) || s.done.includes(m.id)) return;
  s.done.push(m.id); events.push('mission:' + m.id + ':complete');
  s.suppressed = s.suppressed.filter(p => !(m.suppress ?? []).includes(p));
  for (const g of m.grants ?? []) if (!s.granted.includes(g)) s.granted.push(g);
  for (const [k, v] of Object.entries(m.reward ?? {})) s.items[k] = (s.items[k] ?? 0) + v;
  if (m.unlocksWorld && !s.worlds.includes(m.unlocksWorld)) { s.worlds.push(m.unlocksWorld); events.push('world:' + m.unlocksWorld); }
  const next = missions.find(x => !s.done.includes(x.id));
  s.active = next?.id ?? null;
  if (next) {
    for (const p of next.suppress ?? []) if (!s.suppressed.includes(p)) s.suppressed.push(p);
    events.push('mission:' + next.id + ':start');
    const here = s.position.split('@')[0]!;
    for (const ob of next.objectives) if (ob.kind === 'enter' && ob.target === here && !objectiveDone(s, next, ob)) { s.progress[key(next, ob)] = 1; finishObjective(s, next, ob, events); }
    maybeComplete(s, next, events);
  }
}
const clone = (s: CampaignState): CampaignState => ({ ...s, done: [...s.done], granted: [...s.granted], suppressed: [...s.suppressed], progress: { ...s.progress }, items: { ...s.items }, worlds: [...s.worlds], log: [...s.log] });

/** Pure reducer: every accepted event changes real state, every rejected one explains why. */
export function step(prev: CampaignState, ev: CampaignEvent): Outcome {
  const s = clone(prev); const events: string[] = [];
  const fail = (reason: string): Outcome => ({ state: prev, ok: false, reason, events: [] });
  const m = s.active ? missionById.get(s.active) : undefined;
  if (ev.type === 'move') {
    if (!route(s.position, ev.to, effective(s))) return fail('no open route');
    s.position = ev.to;
    const roomId = ev.to.split('@')[0]!;
    if (m) for (const ob of m.objectives) if (ob.kind === 'enter' && ob.target === roomId && !objectiveDone(s, m, ob)) {
      s.progress[key(m, ob)] = 1; finishObjective(s, m, ob, events);
    }
  } else {
    if (!m) return fail('no active mission');
    const here = s.position.split('@')[0]!;
    const ob = m.objectives.find(x => x.kind === ev.kind && x.target === ev.target && !objectiveDone(s, m, x));
    if (!ob) return fail('not an open objective');
    if (ob.room !== here) return fail('wrong room');
    // earlier required objectives must be finished first (ordered), optional ones may be taken any time
    const idx = m.objectives.indexOf(ob);
    if (!ob.optional && !m.unordered && m.objectives.slice(0, idx).some(x => !x.optional && !objectiveDone(s, m, x))) return fail('objective locked');
    const k = key(m, ob); s.progress[k] = Math.min(need(ob), (s.progress[k] ?? 0) + (ev.n ?? 1));
    if (objectiveDone(s, m, ob)) finishObjective(s, m, ob, events);
  }
  if (m) maybeComplete(s, m, events);
  s.log.push(...events);
  return { state: s, ok: true, events };
}
export const roomOfObjective = (ob: Objective) => room(ob.room);
