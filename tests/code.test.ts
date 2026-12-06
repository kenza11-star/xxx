import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { challenges, check, quizzes } from '../shared/code/challenges.js';
import { evaluate } from '../shared/code/circuit.js';
import { complete, highlightHtml, tokenize } from '../shared/code/highlight.js';
import { byEra, getLanguage, languages, registerLanguage } from '../shared/code/languages.js';
import { runBot } from '../shared/code/robot.js';
import { defaultLimits, run } from '../shared/code/vm.js';

const required = ['assembly', 'fortran', 'cobol', 'lisp', 'basic', 'pascal', 'c', 'cpp', 'objc', 'java', 'python', 'javascript', 'php', 'ruby', 'csharp', 'lua', 'sql', 'rust', 'go', 'kotlin', 'swift', 'typescript', 'dart'];

test('registry covers every required language plus historical extras, sorted by year', () => {
  for (const id of required) assert.ok(getLanguage(id), id);
  assert.ok(languages().length >= 30);
  const years = languages().map(l => l.year); assert.deepEqual(years, [...years].sort((a, b) => a - b));
  for (const l of languages()) { assert.ok(l.summary.length > 30 && l.creator && l.hello.trim().length > 5 && l.paradigms.length, l.id); }
  assert.ok(byEra('Early Computing').some(l => l.id === 'cobol'));
});
test('registry is extensible and rejects incomplete entries', () => {
  assert.throws(() => registerLanguage({ id: 'x', name: 'X', year: 1, creator: '', era: 'Ancient Logic', paradigms: [], summary: '', hello: '', keywords: [], quotes: [] }));
  registerLanguage({ id: 'zz-test', name: 'ZZ', year: 3000, creator: 'test', era: 'AI & Quantum', paradigms: ['x'], summary: 'a test language entry for extensibility', hello: 'say hi', keywords: ['say'], quotes: ['"'] });
  assert.equal(languages().at(-1)!.id, 'zz-test');
});
test('highlighter is lossless for every language sample and classifies tokens', () => {
  for (const l of languages()) assert.equal(tokenize(l, l.hello).map(t => t.text).join(''), l.hello, l.id);
  const toks = tokenize('python', 'def f(x):  # note\n  return "a#b" + 3\n');
  assert.deepEqual(toks.filter(t => t.type !== 'space' && t.type !== 'op').map(t => `${t.type}:${t.text}`), ['keyword:def', 'ident:f', 'ident:x', 'comment:# note', 'keyword:return', 'string:"a#b"', 'number:3']);
  assert.ok(tokenize('c', '/* x */ int y;').some(t => t.type === 'comment' && t.text === '/* x */'));
  assert.ok(tokenize('cobol', 'display "x".').some(t => t.type === 'keyword'));
});
test('highlight HTML escapes code so it cannot inject markup', () => {
  const html = highlightHtml('javascript', 'const s = "<img src=x onerror=alert(1)>";');
  assert.ok(!html.includes('<img') && html.includes('&lt;img'));
});
test('completion offers keywords, snippets and identifiers from the file', () => {
  assert.ok(complete('python', '', 're').some(c => c.label === 'return'));
  assert.ok(complete('python', '', 'for').some(c => c.kind === 'snippet'));
  assert.ok(complete('python', 'robot_speed = 3\nrob', 'rob').some(c => c.label === 'robot_speed' && c.kind === 'local'));
  assert.deepEqual(complete('python', '', ''), []);
});

test('LU-ASM executes programs and enforces limits', () => {
  assert.deepEqual(run('mov a, 2\nmul a, 21\nout a').output, [42]);
  assert.deepEqual(run('call f\nout a\nhalt\nf:\n  mov a, 9\n  ret').output, [9]);
  assert.deepEqual(run('mov [3], 5\nmov b, [3]\nout b').output, [5]);
  assert.equal(run('loop: jmp loop').error?.kind, 'limit');
  assert.equal(run('push a\nloop:\n  push a\n  jmp loop').error?.kind, 'limit');
  assert.equal(run('mov a, 1\nmod a, 0').error?.message, 'division by zero');
  assert.match(run('mov a, [99]').error!.message, /out of range/);
  assert.match(run('jmp nowhere').error!.message, /unknown label/);
  assert.match(run('frobnicate a').error!.message, /unknown instruction/);
  assert.match(run('mov 3, a').error!.message, /cannot write/);
  assert.equal(run('in a').error?.message, 'input exhausted');
  assert.equal(run('out 1\n'.repeat(defaultLimits.maxOutput + 1)).error?.kind, 'limit');
  assert.equal(run('nop\n'.repeat(5)).error?.line, 1);
  assert.equal(run('out 1\n'.repeat(250)).error?.kind, 'limit', 'program size limit');
});
test('the VM has no escape hatches: no host objects are reachable from source text', () => {
  for (const src of ['process.exit(1)', 'require("fs")', 'mov a, constructor', 'out __proto__', '__proto__: out 1']) {
    const r = run(src); assert.ok(r.steps < 100 && Object.keys(r.regs).join() === 'a,b,c,d', src);
  }
  assert.equal(run('constructor: jmp constructor').error?.kind, 'limit', 'JS prototype names are ordinary labels, and loops are still capped');
  assert.equal(Object.getPrototypeOf(run('out 1').regs), Object.prototype);
});

test('LU-BOT follows commands, detects walls and loops forever safely', () => {
  const map = { rows: ['#####', '#S.G#', '#####'] };
  assert.equal(runBot(map, 'forward\nforward').atGoal, true);
  assert.match(runBot(map, 'left\nforward').error!, /wall/);
  assert.match(runBot(map, 'repeat 100\n forward\nend').error!, /wall/);
  assert.match(runBot(map, 'while front_clear\n left\n right\nend').error!, /infinite loop/);
  const items = runBot({ rows: ['#####', '#S*.#', '#####'] }, 'forward\npick'); assert.equal(items.collected, 1);
  assert.equal(runBot({ rows: ['#####', '#S*.#', '#####'] }, 'pick').collected, 0, 'pick only works on a tile with a cell');
  assert.match(runBot(map, 'repeat 2\n forward').error!, /missing END/);
  assert.match(runBot(map, 'repeat 1000\n forward\nend').error!, /above 100/);
  assert.match(runBot(map, 'dance').error!, /unknown command/);
});
test('circuits evaluate truth tables and reject loops and undefined wires', () => {
  assert.deepEqual(evaluate('out = AND a b', ['a', 'b']).table, [false, false, false, true]);
  assert.deepEqual(evaluate('x = NAND a b\nout = NOT x', ['a', 'b']).table, [false, false, false, true]);
  assert.match(evaluate('out = AND a q', ['a', 'b']).error!, /not defined/);
  assert.match(evaluate('out = AND out a', ['a']).error!, /not defined/);
  assert.match(evaluate('x = AND a b', ['a', 'b']).error!, /no wire named/);
  assert.match(evaluate('out = NOT a b', ['a']).error!, /expected|takes/);
  assert.match(evaluate('a = NOT a\nout = a', ['a']).error!, /already driven/);
  assert.match(evaluate(Array.from({ length: 13 }, (_, i) => `w${i} = NOT a`).join('\n') + '\nout = NOT a', ['a']).error!, /more than/);
});

test('every challenge: the starter fails, the reference solution passes (so each is solvable and none is pre-solved)', () => {
  assert.ok(challenges.some(c => c.difficulty === 'beginner') && challenges.some(c => c.difficulty === 'advanced'));
  assert.deepEqual([...new Set(challenges.map(c => c.kind))].sort(), ['asm', 'circuit', 'robot']);
  for (const c of challenges) {
    assert.equal(check(c, c.starter).passed, false, c.id + ' starter must not already pass');
    const v = check(c, c.solution); assert.ok(v.passed, `${c.id}: ${v.detail.join('; ')}`);
  }
  assert.equal(new Set(challenges.map(c => c.id)).size, challenges.length);
});
test('debugging challenges fail for the stated reason', () => {
  const dbg = challenges.find(c => c.id === 'debug_counter')!; assert.match(check(dbg, dbg.starter).detail[0]!, /expected/);
  const scan = challenges.find(c => c.id === 'scan_anomaly')!; assert.match(check(scan, scan.starter).detail[0]!, /infinite loop/);
});
test('mission-referenced challenges exist', async () => {
  const { missions } = await import('../shared/facility/missions.js');
  const ids = new Set(challenges.map(c => c.id));
  for (const m of missions) for (const o of m.objectives) if (o.kind === 'solve' && o.target !== 'power_board') assert.ok(ids.has(o.target), o.target);
});
test('Python and JavaScript quiz answers are verified by actually running them', () => {
  assert.ok(quizzes.length >= 9);
  for (const q of quizzes) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length && getLanguage(q.lang), q.code);
    let out: string | undefined;
    if (q.lang === 'python') out = execFileSync('python3', ['-I', '-c', q.code], { encoding: 'utf8', timeout: 5000 }).trim();
    if (q.lang === 'javascript') out = execFileSync(process.execPath, ['-e', q.code], { encoding: 'utf8', timeout: 5000 }).trim();
    if (out !== undefined) assert.equal(out, q.options[q.answer], q.code);
  }
});
