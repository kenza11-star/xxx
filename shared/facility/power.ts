/** Reactor power-distribution puzzle: close breakers so required loads are fed without overloading the core. */
export interface Breaker { id: string; a: string; b: string }
export interface Load { id: string; draw: number; required: boolean; room: string }
export interface PowerPuzzle { source: string; capacity: number; breakers: readonly Breaker[]; loads: readonly Load[]; start: readonly boolean[] }
export interface PowerResult { powered: string[]; draw: number; overload: boolean; solved: boolean }

export const reactorBoard: PowerPuzzle = {
  source: 'core', capacity: 60,
  breakers: [
    { id: 'B1', a: 'core', b: 'busA' }, { id: 'B2', a: 'core', b: 'busB' }, { id: 'B3', a: 'busA', b: 'busB' },
    { id: 'B4', a: 'busA', b: 'lights' }, { id: 'B5', a: 'busA', b: 'lifts' }, { id: 'B6', a: 'busB', b: 'archive' },
    { id: 'B7', a: 'busB', b: 'research' }, { id: 'B8', a: 'busA', b: 'security' }, { id: 'B9', a: 'busB', b: 'lifts' },
  ],
  loads: [
    { id: 'lights', draw: 10, required: true, room: 'atrium' }, { id: 'lifts', draw: 20, required: true, room: 'atrium' },
    { id: 'archive', draw: 15, required: true, room: 'archive' }, { id: 'research', draw: 30, required: false, room: 'research' },
    { id: 'security', draw: 10, required: false, room: 'security' },
  ],
  // the damaged board starts with the heavy optional loads connected and the core cut off from bus B
  start: [true, false, false, true, false, false, true, true, false],
};

export function evaluate(p: PowerPuzzle, closed: readonly boolean[]): PowerResult {
  const seen = new Set([p.source]); const queue = [p.source];
  while (queue.length) {
    const n = queue.shift()!;
    p.breakers.forEach((b, i) => {
      if (!closed[i]) return;
      const other = b.a === n ? b.b : b.b === n ? b.a : undefined;
      if (other && !seen.has(other)) { seen.add(other); queue.push(other); }
    });
  }
  const fed = p.loads.filter(l => seen.has(l.id));
  const draw = fed.reduce((s, l) => s + l.draw, 0);
  const overload = draw > p.capacity;
  const powered = overload ? [] : fed.map(l => l.id);
  return { powered, draw, overload, solved: !overload && p.loads.filter(l => l.required).every(l => powered.includes(l.id)) };
}
export const toggle = (state: readonly boolean[], i: number) => state.map((v, j) => (j === i ? !v : v));
/** Fewest toggles from the start state to any solved state (brute force, 2^n). */
export function solve(p: PowerPuzzle): number[] | undefined {
  let best: number[] | undefined;
  for (let mask = 0; mask < 1 << p.breakers.length; mask++) {
    const s = p.breakers.map((_, i) => !!(mask >> i & 1));
    if (!evaluate(p, s).solved) continue;
    const flips = s.flatMap((v, i) => (v !== p.start[i] ? [i] : []));
    if (!best || flips.length < best.length) best = flips;
  }
  return best;
}
