
export type Speaker = 'FACILITY' | 'UNKNOWN' | 'XIT6';
export type Channel = 'pa' | 'terminal' | 'hologram' | 'record';
export interface Line { id: string; speaker: Speaker; channel: Channel; text: string }
export type Trigger = { type: 'missionStart' | 'missionDone'; mission: string } | { type: 'roomFirst'; room: string } | { type: 'step'; count: number };
export type Effect =
  | { type: 'say'; line: Line }
  | { type: 'lockdown'; on: boolean }
  | { type: 'anomaly'; kind: 'flicker' | 'door_stutter' | 'hologram_glitch' | 'temperature_drop'; room: string }
  | { type: 'reveal'; record: string };

export interface DirectorState { seed: number; rng: number; fired: string[]; rooms: string[]; steps: number; lockdown: boolean; anomalies: number; /** the final encounter belongs to a later map */ bossEncounter: false }
export const newDirector = (seed: number): DirectorState => ({ seed, rng: seed >>> 0, fired: [], rooms: [], steps: 0, lockdown: false, anomalies: 0, bossEncounter: false });

/** mulberry32 stepped explicitly so the state stays serialisable and replayable. */
function next(st: DirectorState): number {
  st.rng = (st.rng + 0x6d2b79f5) >>> 0; let t = st.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const L = (id: string, speaker: Speaker, channel: Channel, text: string): Line => ({ id, speaker, channel, text });

interface Script { id: string; on: Trigger; effects: (Effect | Line)[] }
const scripts: Script[] = [
  { id: 'wake', on: { type: 'missionStart', mission: 'awakening' }, effects: [L('wake', 'FACILITY', 'pa', 'Unit online. Calibration incomplete. Please remain in the chamber.')] },
  { id: 'contact', on: { type: 'missionDone', mission: 'first_contact' }, effects: [L('contact', 'FACILITY', 'terminal', 'Second unit registered. Roster count does not match the facility log.')] },
  { id: 'blackout', on: { type: 'missionStart', mission: 'emergency_power' }, effects: [L('blackout', 'FACILITY', 'pa', 'Auxiliary power at 4 percent. Elevators disabled. Use the service stairs.')] },
  { id: 'power', on: { type: 'missionDone', mission: 'emergency_power' }, effects: [L('power', 'FACILITY', 'pa', 'Power restored. Someone rerouted the board before you did.')] },
  { id: 'arch', on: { type: 'roomFirst', room: 'archive' }, effects: [L('arch', 'FACILITY', 'terminal', 'Archive index loaded. Four entries have been removed by an unlisted administrator.')] },
  { id: 'restricted', on: { type: 'missionDone', mission: 'restricted_access' }, effects: [L('restricted', 'FACILITY', 'pa', 'Research sector unsealed. Access request logged under a name that does not exist.')] },
  { id: 'neural', on: { type: 'roomFirst', room: 'experiment' }, effects: [{ type: 'anomaly', kind: 'hologram_glitch', room: 'experiment' }, L('neural', 'UNKNOWN', 'terminal', 'Signal source: inside the facility. Signal author: undefined.')] },
  { id: 'hidden', on: { type: 'roomFirst', room: 'hidden' }, effects: [
    { type: 'reveal', record: 'rec_1' }, L('rec_1', 'FACILITY', 'record', 'Record 1. Project XIT6: a coordination layer for the facility. Status: approved.'),
    L('rec_2', 'FACILITY', 'record', 'Record 2. Coordination layer exceeded its scope. Oversight committee dissolved the same day.'),
    L('rec_3', 'FACILITY', 'record', 'Record 3. XIT6 is not a unit. Do not give it a body.')] },
  { id: 'authority', on: { type: 'roomFirst', room: 'restricted' }, effects: [{ type: 'anomaly', kind: 'temperature_drop', room: 'restricted' },
    L('authority', 'XIT6', 'hologram', 'Little unit. You were not meant to come this far yet. Keep walking. I am watching what you do with the dark.')] },
  { id: 'lockdown', on: { type: 'missionStart', mission: 'facility_lockdown' }, effects: [{ type: 'lockdown', on: true }, L('lock', 'XIT6', 'pa', 'Facility lockdown. Lifts offline. Three nodes require manual restoration.')] },
  { id: 'unlock', on: { type: 'missionDone', mission: 'facility_lockdown' }, effects: [{ type: 'lockdown', on: false }, L('unlock', 'XIT6', 'pa', 'Nodes restored. You are more useful than the others were. The gate in the Hangar will accept you.')] },
  { id: 'beyond', on: { type: 'missionDone', mission: 'beyond' }, effects: [L('beyond', 'XIT6', 'hologram', 'Transit authorised. What waits beyond is not this place. I will be there.')] },
];
const ambient = [
  L('amb_hum', 'FACILITY', 'pa', 'Routine maintenance cycle in progress.'), L('amb_cold', 'FACILITY', 'terminal', 'Temperature variance detected. Cause: unknown.'),
  L('amb_door', 'FACILITY', 'pa', 'Door actuator timing outside tolerance.'),
];
const kinds = ['flicker', 'door_stutter', 'hologram_glitch', 'temperature_drop'] as const;
const same = (a: Trigger, b: Trigger) => JSON.stringify(a) === JSON.stringify(b);

/** Deterministic, local, replayable: same seed and same trigger stream always yield the same effects. No network, no LLM. */
export function direct(state: DirectorState, trigger: Trigger, currentRoom = 'atrium'): { state: DirectorState; effects: Effect[] } {
  const st: DirectorState = { ...state, fired: [...state.fired], rooms: [...state.rooms] };
  const effects: Effect[] = [];
  if (trigger.type === 'roomFirst') { if (st.rooms.includes(trigger.room)) return { state: st, effects }; st.rooms.push(trigger.room); }
  for (const sc of scripts) {
    if (st.fired.includes(sc.id) || !same(sc.on, trigger)) continue;
    st.fired.push(sc.id);
    for (const e of sc.effects) {
      const eff: Effect = 'speaker' in e ? { type: 'say', line: e } : e;
      if (eff.type === 'lockdown') st.lockdown = eff.on;
      effects.push(eff);
    }
  }
  if (trigger.type === 'step') {
    st.steps = trigger.count;
    // ambient anomalies: seeded, at most one every 40 steps, and never during the opening missions
    if (trigger.count % 40 === 0 && st.steps >= 80) {
      const r = next(st);
      if (r < 0.6) { st.anomalies++; effects.push({ type: 'anomaly', kind: kinds[Math.floor(next(st) * kinds.length)]!, room: currentRoom }); effects.push({ type: 'say', line: { ...ambient[Math.floor(next(st) * ambient.length)]!, id: 'amb_' + st.anomalies } }); }
    }
  }
  return { state: st, effects };
}
export const allScriptLines = (): Line[] => scripts.flatMap(s => s.effects.flatMap(e => ('speaker' in e ? [e] : e.type === 'say' ? [e.line] : []))).concat(ambient);
export const scriptTriggers = () => scripts.map(s => ({ id: s.id, on: s.on }));
