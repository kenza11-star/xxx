/** LU-ASM: a tiny assembly language executed by an interpreter with hard resource limits. No host access of any kind. */
export interface VmLimits { maxInstructions: number; maxSteps: number; maxStack: number; maxOutput: number; memory: number }
export const defaultLimits: VmLimits = { maxInstructions: 200, maxSteps: 20000, maxStack: 64, maxOutput: 128, memory: 64 };
export interface VmError { kind: 'syntax' | 'runtime' | 'limit'; line: number; message: string }
export interface VmResult { ok: boolean; output: number[]; steps: number; regs: Record<string, number>; error?: VmError }

type Operand = { t: 'reg'; r: string } | { t: 'imm'; v: number } | { t: 'mem'; inner: Operand };
interface Ins { op: string; args: Operand[]; label?: string; line: number }
const ops: Record<string, number> = { mov: 2, add: 2, sub: 2, mul: 2, mod: 2, cmp: 2, jmp: 1, je: 1, jne: 1, jl: 1, jg: 1, jle: 1, jge: 1, push: 1, pop: 1, call: 1, ret: 0, in: 1, out: 1, halt: 0, inc: 1, dec: 1 };
const jumps = new Set(['jmp', 'je', 'jne', 'jl', 'jg', 'jle', 'jge', 'call']);

class Fail extends Error { constructor(public err: VmError) { super(err.message); } }
const syn = (line: number, message: string) => new Fail({ kind: 'syntax', line, message });

function operand(src: string, line: number): Operand {
  const s = src.trim().toLowerCase();
  if (/^[abcd]$/.test(s)) return { t: 'reg', r: s };
  if (/^-?\d+$/.test(s)) { const v = Number(s); if (!Number.isSafeInteger(v) || Math.abs(v) > 2 ** 31) throw syn(line, 'number out of range'); return { t: 'imm', v }; }
  const m = /^\[(.+)\]$/.exec(s); if (m) { const inner = operand(m[1]!, line); if (inner.t === 'mem') throw syn(line, 'nested memory operand'); return { t: 'mem', inner }; }
  throw syn(line, `bad operand "${src.trim()}"`);
}
export function assemble(source: string, limits = defaultLimits): { program: Ins[]; labels: Map<string, number> } {
  const program: Ins[] = []; const labels = new Map<string, number>();
  source.split('\n').forEach((raw, i) => {
    const line = i + 1; let text = raw.replace(/;.*$/, '').trim(); if (!text) return;
    const lab = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(text);
    if (lab) { if (labels.has(lab[1]!.toLowerCase())) throw syn(line, `duplicate label ${lab[1]}`); labels.set(lab[1]!.toLowerCase(), program.length); text = lab[2]!.trim(); if (!text) return; }
    const m = /^([A-Za-z]+)\s*(.*)$/.exec(text); if (!m) throw syn(line, 'unreadable line');
    const op = m[1]!.toLowerCase(); if (!(op in ops)) throw syn(line, `unknown instruction "${m[1]}"`);
    const rest = m[2]!.trim();
    if (jumps.has(op)) { if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(rest)) throw syn(line, `${op} needs a label`); program.push({ op, args: [], label: rest.toLowerCase(), line }); }
    else {
      const parts = rest ? rest.split(',') : []; if (parts.length !== ops[op]) throw syn(line, `${op} takes ${ops[op]} operand(s)`);
      program.push({ op, args: parts.map(p => operand(p, line)), line });
    }
    if (program.length > limits.maxInstructions) throw new Fail({ kind: 'limit', line, message: `program longer than ${limits.maxInstructions} instructions` });
  });
  for (const ins of program) if (ins.label !== undefined && !labels.has(ins.label)) throw syn(ins.line, `unknown label "${ins.label}"`);
  return { program, labels };
}

export function run(source: string, input: readonly number[] = [], limits: VmLimits = defaultLimits): VmResult {
  const regs: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 }; const output: number[] = []; let steps = 0;
  const done = (error?: VmError): VmResult => ({ ok: !error, output, steps, regs: { ...regs }, error });
  let asm; try { asm = assemble(source, limits); } catch (e) { if (e instanceof Fail) return done(e.err); throw e; }
  const { program, labels } = asm; const mem = new Array<number>(limits.memory).fill(0); const stack: number[] = [];
  let pc = 0, flag = 0, inPos = 0; let cur: Ins | undefined;
  const rt = (message: string, kind: VmError['kind'] = 'runtime'): never => { throw new Fail({ kind, line: cur?.line ?? 0, message }); };
  const val = (o: Operand): number => o.t === 'imm' ? o.v : o.t === 'reg' ? regs[o.r]! : mem[addr(o.inner)]!;
  const addr = (o: Operand): number => { const a = o.t === 'imm' ? o.v : o.t === 'reg' ? regs[o.r]! : NaN; if (!Number.isInteger(a) || a < 0 || a >= limits.memory) rt(`memory address ${a} out of range`); return a; };
  const set = (o: Operand, v: number) => { const w = v | 0; if (o.t === 'reg') regs[o.r] = w; else if (o.t === 'mem') mem[addr(o.inner)] = w; else rt('cannot write to a number'); };
  try {
    while (pc < program.length) {
      if (++steps > limits.maxSteps) rt(`stopped after ${limits.maxSteps} steps (possible infinite loop)`, 'limit');
      cur = program[pc]!; const [x, y] = cur.args; let jump: number | undefined;
      switch (cur.op) {
        case 'mov': set(x!, val(y!)); break;
        case 'add': set(x!, val(x!) + val(y!)); break;
        case 'sub': set(x!, val(x!) - val(y!)); break;
        case 'mul': set(x!, Math.imul(val(x!), val(y!))); break;
        case 'mod': { const d = val(y!); if (d === 0) rt('division by zero'); set(x!, val(x!) % d); break; }
        case 'inc': set(x!, val(x!) + 1); break;
        case 'dec': set(x!, val(x!) - 1); break;
        case 'cmp': flag = Math.sign(val(x!) - val(y!)); break;
        case 'jmp': jump = labels.get(cur.label!)!; break;
        case 'je': if (flag === 0) jump = labels.get(cur.label!)!; break;
        case 'jne': if (flag !== 0) jump = labels.get(cur.label!)!; break;
        case 'jl': if (flag < 0) jump = labels.get(cur.label!)!; break;
        case 'jg': if (flag > 0) jump = labels.get(cur.label!)!; break;
        case 'jle': if (flag <= 0) jump = labels.get(cur.label!)!; break;
        case 'jge': if (flag >= 0) jump = labels.get(cur.label!)!; break;
        case 'push': if (stack.length >= limits.maxStack) rt('stack overflow', 'limit'); stack.push(val(x!)); break;
        case 'pop': if (!stack.length) rt('stack underflow'); set(x!, stack.pop()!); break;
        case 'call': if (stack.length >= limits.maxStack) rt('stack overflow', 'limit'); stack.push(pc + 1); jump = labels.get(cur.label!)!; break;
        case 'ret': if (!stack.length) rt('ret with empty stack'); jump = stack.pop()!; break;
        case 'in': if (inPos >= input.length) rt('input exhausted'); set(x!, input[inPos++]!); break;
        case 'out': if (output.length >= limits.maxOutput) rt('output limit reached', 'limit'); output.push(val(x!)); break;
        case 'halt': return done();
      }
      pc = jump ?? pc + 1;
    }
    return done();
  } catch (e) { if (e instanceof Fail) return done(e.err); throw e; }
}
