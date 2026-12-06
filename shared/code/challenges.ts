import { evaluate } from './circuit.js';
import { run } from './vm.js';
import { runBot } from './robot.js';
import type { BotMap } from './robot.js';

export type Difficulty = 'beginner' | 'advanced';
interface Base { id: string; title: string; prompt: string; difficulty: Difficulty; hint: string; /** starter text shown in the editor */ starter: string; /** reference solution, used by tests and the "show answer" step */ solution: string; unlocks?: string }
export interface AsmChallenge extends Base { kind: 'asm'; tests: { input: number[]; expected: number[] }[]; debug?: boolean }
export interface BotChallenge extends Base { kind: 'robot'; map: BotMap; goal: 'reach' | 'collect_all' }
export interface CircuitChallenge extends Base { kind: 'circuit'; inputs: string[]; truth: boolean[] }
export type Challenge = AsmChallenge | BotChallenge | CircuitChallenge;

const F = false, T = true;
export const challenges: Challenge[] = [
  { id: 'boot_sequence', kind: 'asm', difficulty: 'beginner', title: 'Boot sequence', prompt: 'The pod expects the numbers 1, 2, 3 on its output port. Use OUT to print each one.',
    hint: 'OUT 1 prints the number 1.', starter: '; print 1, 2, 3\n', solution: 'out 1\nout 2\nout 3\n', tests: [{ input: [], expected: [1, 2, 3] }] },
  { id: 'lesson_hello', kind: 'asm', difficulty: 'beginner', title: 'Lesson 1: Output', prompt: 'Read one number with IN and print it back with OUT.',
    hint: 'IN a stores the next input number in register a. OUT a prints it.', starter: 'in a\n; now print it\n', solution: 'in a\nout a\n', tests: [{ input: [7], expected: [7] }, { input: [42], expected: [42] }] },
  { id: 'lesson_loop', kind: 'asm', difficulty: 'beginner', title: 'Lesson 2: Loops', prompt: 'Read n, then print 1, 2, ..., n.',
    hint: 'Keep a counter in a. After OUT a, INC a and CMP a, b. JLE jumps back while a <= b.', starter: 'in b\nmov a, 1\nloop:\n  ; print a, count up, repeat while a <= b\n',
    solution: 'in b\nmov a, 1\nloop:\n  out a\n  inc a\n  cmp a, b\n  jle loop\n', tests: [{ input: [1], expected: [1] }, { input: [3], expected: [1, 2, 3] }, { input: [5], expected: [1, 2, 3, 4, 5] }] },
  { id: 'debug_counter', kind: 'asm', debug: true, difficulty: 'beginner', title: 'Debug: the counter', prompt: 'This program should print 1..n but stops one short. Find the bug.',
    hint: 'Compare the jump after CMP with the one in the loop lesson.', starter: 'in b\nmov a, 1\nloop:\n  out a\n  inc a\n  cmp a, b\n  jl loop\n',
    solution: 'in b\nmov a, 1\nloop:\n  out a\n  inc a\n  cmp a, b\n  jle loop\n', tests: [{ input: [1], expected: [1] }, { input: [4], expected: [1, 2, 3, 4] }, { input: [6], expected: [1, 2, 3, 4, 5, 6] }] },
  { id: 'algo_fibonacci', kind: 'asm', difficulty: 'advanced', title: 'Algorithm: Fibonacci', prompt: 'Read n (at least 2) and print the first n Fibonacci numbers: 1, 1, 2, 3, 5, ...',
    hint: 'Keep two registers for the last two numbers, add them for the next, then shift.', starter: 'in d\n; a and b hold the last two values\n',
    solution: 'in d\nmov a, 1\nmov b, 1\nout a\nout b\nsub d, 2\nloop:\n  cmp d, 0\n  jle done\n  mov c, a\n  add c, b\n  out c\n  mov a, b\n  mov b, c\n  dec d\n  jmp loop\ndone:\n',
    tests: [{ input: [2], expected: [1, 1] }, { input: [6], expected: [1, 1, 2, 3, 5, 8] }, { input: [10], expected: [1, 1, 2, 3, 5, 8, 13, 21, 34, 55] }] },
  { id: 'scan_anomaly', kind: 'asm', debug: true, difficulty: 'beginner', title: 'Debug: scanner script', prompt: 'The scanner should add readings until it reads 0, then print the sum. It never finishes. Fix it.',
    hint: 'Read the next value inside the loop.', starter: 'in a\nloop:\n  cmp a, 0\n  je done\n  add b, a\n  jmp loop\ndone:\n  out b\n',
    solution: 'loop:\n  in a\n  cmp a, 0\n  je done\n  add b, a\n  jmp loop\ndone:\n  out b\n', tests: [{ input: [0], expected: [0] }, { input: [5, 0], expected: [5] }, { input: [3, 4, 5, 0], expected: [12] }] },
  { id: 'algo_gcd', kind: 'asm', difficulty: 'advanced', title: 'Algorithm: GCD', prompt: 'Read two numbers and print their greatest common divisor (Euclid).',
    hint: 'gcd(a, b) = gcd(b, a mod b) until b is 0.', starter: 'in a\nin b\n', solution: 'in a\nin b\nloop:\n  cmp b, 0\n  je done\n  mov c, a\n  mod c, b\n  mov a, b\n  mov b, c\n  jmp loop\ndone:\n  out a\n',
    tests: [{ input: [12, 18], expected: [6] }, { input: [17, 5], expected: [1] }, { input: [100, 75], expected: [25] }] },
  { id: 'circuit_lock', kind: 'circuit', difficulty: 'beginner', title: 'Research door lock', prompt: 'The lock opens only when exactly one of A and B is on, and C is on. Wire gates so that out matches the table.',
    hint: 'XOR of a and b, then AND with c.', inputs: ['a', 'b', 'c'], truth: [F, F, F, T, T, F, F, F, F].slice(0, 8).map((_, i) => ((i >> 2 & 1) !== (i >> 1 & 1)) && !!(i & 1)),
    starter: '# inputs: a b c    output wire: out\n', solution: 'x = XOR a b\nout = AND x c\n', unlocks: 'research' },
  { id: 'robot_corridor', kind: 'robot', difficulty: 'beginner', title: 'Robot: the corridor', prompt: 'Drive the robot to the goal G.', goal: 'reach', hint: 'REPEAT 4 followed by FORWARD and END moves four tiles.',
    map: { rows: ['#######', '#S...G#', '#######'] }, starter: '# S faces east\n', solution: 'repeat 4\n  forward\nend\n' },
  { id: 'robot_collect', kind: 'robot', difficulty: 'advanced', title: 'Robot: collect the cells', prompt: 'Collect every energy cell * and stop on the goal G.', goal: 'collect_all', hint: 'A loop with FORWARD and PICK handles each tile.',
    map: { rows: ['##########', '#S*.*.*.G#', '##########'] }, starter: '', solution: 'repeat 7\n  forward\n  pick\nend\n' },
];
export const challengeById = new Map(challenges.map(c => [c.id, c]));

export interface Verdict { passed: boolean; detail: string[] }
export function check(ch: Challenge, source: string): Verdict {
  if (source.length > 4000) return { passed: false, detail: ['program too long'] };
  if (ch.kind === 'asm') {
    const detail: string[] = [];
    for (const t of ch.tests) {
      const r = run(source, t.input);
      if (r.error) { detail.push(`${r.error.kind} error${r.error.line ? ' on line ' + r.error.line : ''}: ${r.error.message}`); break; }
      if (JSON.stringify(r.output) !== JSON.stringify(t.expected)) detail.push(`input [${t.input}] expected [${t.expected}] but printed [${r.output}]`);
    }
    return { passed: detail.length === 0, detail };
  }
  if (ch.kind === 'circuit') {
    const r = evaluate(source, ch.inputs);
    if (!r.ok) return { passed: false, detail: [r.error!] };
    const bad = r.table.flatMap((v, i) => (v !== ch.truth[i] ? [i] : []));
    return { passed: bad.length === 0, detail: bad.map(i => `row ${i.toString(2).padStart(ch.inputs.length, '0')} should be ${ch.truth[i] ? 1 : 0}`) };
  }
  const r = runBot(ch.map, source); if (!r.ok) return { passed: false, detail: [r.error!] };
  const items = ch.map.rows.join('').split('*').length - 1; const detail: string[] = [];
  if (!r.atGoal) detail.push('the robot is not on the goal');
  if (ch.goal === 'collect_all' && r.collected < items) detail.push(`collected ${r.collected} of ${items} cells`);
  return { passed: detail.length === 0, detail };
}

/** Predict-the-output lessons for the language archive. Python and JavaScript answers are executed in tests. */
export interface Quiz { lang: string; code: string; options: string[]; answer: number; why: string }
export const quizzes: Quiz[] = [
  { lang: 'python', code: 'print(2 + 3 * 4)', options: ['20', '14', '24'], answer: 1, why: 'Multiplication binds tighter than addition: 3 * 4 = 12, then 2 + 12.' },
  { lang: 'python', code: 'print(len("robot"))', options: ['4', '5', '6'], answer: 1, why: 'len counts the characters: r, o, b, o, t.' },
  { lang: 'python', code: 'print(7 // 2)', options: ['3', '3.5', '4'], answer: 0, why: '// is floor division.' },
  { lang: 'javascript', code: 'console.log([1, 2, 3].length)', options: ['2', '3', '4'], answer: 1, why: 'The array has three elements.' },
  { lang: 'javascript', code: 'console.log("5" + 3)', options: ['8', '53', 'NaN'], answer: 1, why: '+ with a string concatenates, so 3 becomes "3".' },
  { lang: 'c', code: 'printf("%d", 7 / 2);', options: ['3', '3.5', '4'], answer: 0, why: 'Both operands are int, so the division truncates.' },
  { lang: 'lua', code: 'print(#"abc")', options: ['2', '3', 'abc'], answer: 1, why: 'The # operator returns the length of a string.' },
  { lang: 'ruby', code: 'puts 10 % 3', options: ['3', '1', '0'], answer: 1, why: '10 divided by 3 leaves remainder 1.' },
  { lang: 'sql', code: 'SELECT 2 * 3;', options: ['5', '6', '23'], answer: 1, why: 'SQL evaluates arithmetic expressions.' },
];
