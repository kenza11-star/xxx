/** Circuit configuration: a netlist of logic gates evaluated as a truth table. Pure data, no feedback loops allowed. */
export type Gate = 'and' | 'or' | 'xor' | 'nand' | 'nor' | 'not';
const gates: Record<Gate, (a: boolean, b: boolean) => boolean> = { and: (a, b) => a && b, or: (a, b) => a || b, xor: (a, b) => a !== b, nand: (a, b) => !(a && b), nor: (a, b) => !(a || b), not: a => !a };
export const MAX_GATES = 12;
export interface CircuitResult { ok: boolean; table: boolean[]; error?: string }

/** Lines look like `x = XOR a b` or `out = NOT x`. Inputs are named in `inputs`; the result wire is `out`. */
export function evaluate(netlist: string, inputs: readonly string[]): CircuitResult {
  const defs: { name: string; gate: Gate; args: string[]; line: number }[] = [];
  for (const [i, raw] of netlist.split('\n').entries()) {
    const t = raw.replace(/#.*$/, '').trim().toLowerCase(); if (!t) continue;
    const m = /^([a-z_][a-z0-9_]*)\s*=\s*(and|or|xor|nand|nor|not)\s+([a-z_][a-z0-9_]*)(?:\s+([a-z_][a-z0-9_]*))?$/.exec(t);
    if (!m) return { ok: false, table: [], error: `line ${i + 1}: expected "name = GATE a [b]"` };
    const gate = m[2] as Gate; const args = [m[3]!, ...(m[4] ? [m[4]] : [])];
    if (args.length !== (gate === 'not' ? 1 : 2)) return { ok: false, table: [], error: `line ${i + 1}: ${gate.toUpperCase()} takes ${gate === 'not' ? 1 : 2} input(s)` };
    if (inputs.includes(m[1]!) || defs.some(d => d.name === m[1])) return { ok: false, table: [], error: `line ${i + 1}: wire "${m[1]}" is already driven` };
    defs.push({ name: m[1]!, gate, args, line: i + 1 });
  }
  if (defs.length > MAX_GATES) return { ok: false, table: [], error: `more than ${MAX_GATES} gates` };
  const known = new Set(inputs);
  for (const d of defs) { for (const a of d.args) if (!known.has(a)) return { ok: false, table: [], error: `line ${d.line}: wire "${a}" is not defined yet` }; known.add(d.name); }
  if (!known.has('out')) return { ok: false, table: [], error: 'no wire named "out"' };
  const table: boolean[] = [];
  for (let row = 0; row < 1 << inputs.length; row++) {
    const w = new Map(inputs.map((n, i) => [n, !!(row >> (inputs.length - 1 - i) & 1)]));
    for (const d of defs) w.set(d.name, gates[d.gate](w.get(d.args[0]!)!, d.args[1] ? w.get(d.args[1])! : false));
    table.push(w.get('out')!);
  }
  return { ok: true, table };
}
