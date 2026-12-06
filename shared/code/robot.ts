/** LU-BOT: robot programming on a grid. FORWARD, LEFT, RIGHT, PICK, REPEAT n ... END, WHILE FRONT_CLEAR ... END, IF ITEM ... END. */
export interface BotMap { rows: string[] }
export interface BotResult { ok: boolean; steps: number; x: number; y: number; collected: number; atGoal: boolean; error?: string }
type Node = { op: 'forward' | 'left' | 'right' | 'pick'; line: number } | { op: 'repeat'; n: number; body: Node[]; line: number } | { op: 'while' | 'if'; cond: 'front_clear' | 'item'; body: Node[]; line: number };
const MAX_STEPS = 5000, MAX_LINES = 200, MAX_DEPTH = 6;

export function parse(source: string): Node[] {
  const lines = source.split('\n').map((t, i) => ({ t: t.replace(/#.*$/, '').trim().toLowerCase(), line: i + 1 })).filter(l => l.t);
  if (lines.length > MAX_LINES) throw new Error(`program longer than ${MAX_LINES} lines`);
  let i = 0;
  const block = (depth: number): Node[] => {
    if (depth > MAX_DEPTH) throw new Error('blocks nested too deeply');
    const out: Node[] = [];
    while (i < lines.length) {
      const { t, line } = lines[i]!;
      if (t === 'end') return out;
      i++;
      if (t === 'forward' || t === 'left' || t === 'right' || t === 'pick') { out.push({ op: t, line }); continue; }
      const rep = /^repeat (\d+)$/.exec(t);
      if (rep) { const n = Number(rep[1]); if (n > 100) throw new Error(`line ${line}: repeat count above 100`); const body = block(depth + 1); if (lines[i]?.t !== 'end') throw new Error(`line ${line}: missing END`); i++; out.push({ op: 'repeat', n, body, line }); continue; }
      const w = /^(while|if) (front_clear|item)$/.exec(t);
      if (w) { const body = block(depth + 1); if (lines[i]?.t !== 'end') throw new Error(`line ${line}: missing END`); i++; out.push({ op: w[1] as 'while' | 'if', cond: w[2] as 'front_clear' | 'item', body, line }); continue; }
      throw new Error(`line ${line}: unknown command "${t}"`);
    }
    return out;
  };
  const prog = block(0); if (i < lines.length) throw new Error(`line ${lines[i]!.line}: END without a block`); return prog;
}

export function runBot(map: BotMap, source: string): BotResult {
  const grid = map.rows.map(r => r.split('')); let x = 0, y = 0, dir = 0, collected = 0, steps = 0; const dx = [1, 0, -1, 0], dy = [0, 1, 0, -1];
  for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[r]!.length; c++) if (grid[r]![c] === 'S') { x = c; y = r; grid[r]![c] = '.'; }
  const at = (cx: number, cy: number) => grid[cy]?.[cx] ?? '#';
  const res = (error?: string): BotResult => ({ ok: !error, steps, x, y, collected, atGoal: at(x, y) === 'G', error });
  let prog: Node[]; try { prog = parse(source); } catch (e) { return res((e as Error).message); }
  const exec = (nodes: Node[]): string | undefined => {
    for (const n of nodes) {
      if (++steps > MAX_STEPS) return `stopped after ${MAX_STEPS} steps (possible infinite loop)`;
      switch (n.op) {
        case 'forward': { const nx = x + dx[dir]!, ny = y + dy[dir]!; if (at(nx, ny) === '#') return `line ${n.line}: the robot hit a wall`; x = nx; y = ny; break; }
        case 'left': dir = (dir + 3) % 4; break;
        case 'right': dir = (dir + 1) % 4; break;
        case 'pick': if (at(x, y) === '*') { grid[y]![x] = '.'; collected++; } break;
        case 'repeat': for (let k = 0; k < n.n; k++) { const e = exec(n.body); if (e) return e; } break;
        case 'while': while (n.cond === 'front_clear' ? at(x + dx[dir]!, y + dy[dir]!) !== '#' : at(x, y) === '*') { if (++steps > MAX_STEPS) return `stopped after ${MAX_STEPS} steps (possible infinite loop)`; const e = exec(n.body); if (e) return e; } break;
        case 'if': if (n.cond === 'front_clear' ? at(x + dx[dir]!, y + dy[dir]!) !== '#' : at(x, y) === '*') { const e = exec(n.body); if (e) return e; } break;
      }
    }
  };
  return res(exec(prog));
}
