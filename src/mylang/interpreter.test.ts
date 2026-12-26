import test from 'node:test';
import assert from 'node:assert/strict';
import { runMyLang, MAX_LOOP_ITERATIONS } from './interpreter';
import { DEFAULT_SAMPLE_CODE, MYLANG_EXAMPLES } from './examples';

test('ignores // line comments and /* */ block comments without stripping inside strings', () => {
  const result = runMyLang(`
    // This entire line is ignored
    /* Multi-line
       block comment */
    let url = "https://example.com" /* inline */ // trailing
    say url
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['https://example.com']);
});

test('stores variables, enforces const immutability, supports reassignment and compound math', () => {
  const result = runMyLang(`
    const HERO = "Alex"
    let score = 10
    score += 5 * 2
    score++
    score--
    score %= 6
    say "Hello " + HERO
    say score
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['Hello Alex', '2']);

  const constErr = runMyLang(`
    const X = 10
    X = 20
  `);
  assert.equal(constErr.ok, false);
  assert.match(constErr.error?.message ?? '', /const/i);
});

test('supports indented repeat loops and end-terminated repeat loops', () => {
  const result = runMyLang(`
    let total = 0
    repeat 3 times
      total += 5
      say total

    repeat 2 times
      total++
    end
    say "Done: " + total
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['5', '10', '15', 'Done: 17']);
});

test('supports C++-style for loops, while loops, break, and continue', () => {
  const result = runMyLang(`
    for (let i = 0; i < 6; i++) {
      if (i == 2) { continue }
      if (i == 5) { break }
      say i
    }

    let w = 3
    while (w > 0) {
      say "w=" + w
      w--
    }
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['0', '1', '3', '4', 'w=3', 'w=2', 'w=1']);
});

test('supports booleans, >=, <=, &&, ||, !, and else if chains', () => {
  const result = runMyLang(`
    let n = 85
    if (n >= 90 && true) {
      say "A"
    } else if (n >= 80 && !false) {
      say "B"
    } else if (n <= 50 || n == 0) {
      say "Low"
    } else {
      say "C"
    }
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['B']);
});

test('supports functions, return values, local scope, recursion, and depth guard', () => {
  const result = runMyLang(`
    fn fact(n) {
      if (n <= 1) { return 1 }
      return n * fact(n - 1)
    }
    fn doubleVal(x)
      if x == 0 then return 0 end
      return x * 2
    end
    let outer = 99
    say fact(5)
    say doubleVal(6)
    say outer
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['120', '12', '99']);

  const infiniteRec = runMyLang(`
    fn boom(n) { return boom(n + 1) }
    say boom(0)
  `);
  assert.equal(infiniteRec.ok, false);
  assert.match(infiniteRec.error?.message ?? '', /call depth/i);
});

test('supports arrays, indexing, element assignment, and built-in functions', () => {
  const result = runMyLang(`
    let nums = [3, 4]
    push(nums, 5)
    nums[0] = 6
    say len(nums)
    say nums[0]
    say pop(nums)
    say sqrt(pow(3, 2) + pow(4, 2))
    say abs(-7)
  `);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, ['3', '6', '5', '5', '7']);
});

test('prevents infinite or oversized loops across repeat, while, and for', () => {
  const overCap = runMyLang(`
    repeat ${MAX_LOOP_ITERATIONS + 1} times
      say "hi"
    end
  `);
  assert.equal(overCap.ok, false);
  assert.match(overCap.error?.message ?? '', /10,000/);

  const infWhile = runMyLang(`
    let x = 0
    while (true) { x++ }
  `);
  assert.equal(infWhile.ok, false);
  assert.match(infWhile.error?.message ?? '', /safety limit/);
});

test('gives clear beginner-friendly syntax and runtime error messages', () => {
  const undeclared = runMyLang('score = 5');
  assert.equal(undeclared.ok, false);
  assert.match(undeclared.error?.hint ?? '', /let/i);

  const singleEqInIf = runMyLang(`
    let x = 5
    if x = 5 then
      say "yes"
    end
  `);
  assert.equal(singleEqInIf.ok, false);
  assert.match(singleEqInIf.error?.message ?? '', /==/);

  const unclosedString = runMyLang('say "hello');
  assert.equal(unclosedString.ok, false);
  assert.match(unclosedString.error?.message ?? '', /closing quote/i);

  const divZero = runMyLang('say 10 / 0');
  assert.equal(divZero.ok, false);
  assert.match(divZero.error?.message ?? '', /zero/i);

  const typoVar = runMyLang(`
    let score = 10
    say scroe
  `);
  assert.equal(typoVar.ok, false);
  assert.match(typoVar.error?.hint ?? '', /score/);
});

test('default sample and all built-in examples execute cleanly without errors', () => {
  const mainRun = runMyLang(DEFAULT_SAMPLE_CODE);
  assert.equal(mainRun.ok, true, mainRun.error?.message);
  assert.ok(mainRun.output.length >= 6);

  for (const example of MYLANG_EXAMPLES) {
    const res = runMyLang(example.code);
    assert.equal(res.ok, true, `Example "${example.title}" failed: ${res.error?.message}`);
    assert.ok(res.output.length > 0, `Example "${example.title}" produced no output`);
  }
});
