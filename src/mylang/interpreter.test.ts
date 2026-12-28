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

test('supports structs, classes, default fields, methods with this, and member mutation', () => {
  const result = runMyLang(`
    struct Point {
      int x = 1
      int y = 2
      fn move(dx, dy) {
        this.x += dx
        this.y += dy
      }
      fn sum() {
        return this.x + this.y
      }
    }

    class Counter {
      let value = 0
      fn inc() {
        this.value++
      }
    }

    let p = Point(3)
    p.move(2, 5)
    p.x++
    let c = Counter()
    c.inc()
    c.inc()
    say p.x + "," + p.y + "," + p.sum()
    say c.value
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['6,7,13', '2']);
});

test('supports immutable enums and dot member access', () => {
  const result = runMyLang(`
    enum Color {
      RED,
      GREEN = 5,
      BLUE
    }
    say Color.RED + "," + Color.GREEN + "," + Color.BLUE
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['0,5,6']);

  const mutateErr = runMyLang(`
    enum Mode { ON = 1, OFF = 0 }
    Mode.ON = 2
  `);
  assert.equal(mutateErr.ok, false);
  assert.match(mutateErr.error?.message ?? '', /enum|cannot|modify|read-only|immutable/i);
});

test('supports switch/case/default with break and C++-style fallthrough', () => {
  const result = runMyLang(`
    fn label(n) {
      switch (n) {
        case 1:
        case 2:
          return "small"
        case 3:
          say "three"
          break
        default:
          return "other"
      }
      return "broke"
    }
    say label(1)
    say label(2)
    say label(3)
    say label(9)
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['small', 'small', 'three', 'broke', 'other']);
});

test('supports ternary ? :, do..while, range-based for, and prefix ++/--', () => {
  const result = runMyLang(`
    let a = 10
    say (a > 5 ? "big" : "small")
    say (a == 1 ? 100 : a == 10 ? 200 : 300)

    let runs = 0
    do {
      ++runs
    } while (false)
    say runs

    let sum = 0
    for (let x : [2, 4, 6]) {
      sum += x
    }
    say sum

    let letters = ""
    for (let ch : "hi") {
      letters += ch + "-"
    }
    say letters
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['big', '200', '1', '12', 'h-i-']);
});

test('supports typed declarations (int, double, string, bool), const types, and runtime enforcement', () => {
  const result = runMyLang(`
    const int MAX = 10.9
    double ratio = 2.5
    string tag = "ok"
    bool ready = true
    say MAX + "," + ratio + "," + tag + "," + ready
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['10,2.5,ok,true']);

  const badInt = runMyLang('int count = "nope"');
  assert.equal(badInt.ok, false);
  assert.match(badInt.error?.message ?? '', /int|number/i);

  const badBool = runMyLang('bool flag = 1');
  assert.equal(badBool.ok, false);
  assert.match(badBool.error?.message ?? '', /bool/i);
});

test('supports cout << endl stream output and new stdlib built-ins', () => {
  const result = runMyLang(`
    cout << "a=" << 1 << " b=" << 2 << endl
    cout << "part1 "
    cout << "part2" << endl

    let arr = [3, 1, 2]
    say sort(arr)
    say reverse([1, 2, 3])
    say contains(arr, 2)
    say contains("NileML", "ML")
    say toUpper("nile")
    say toLower("ML")
    say substr("NileML", 4, 2)
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, [
    'a=1 b=2',
    'part1 part2',
    '[1, 2, 3]',
    '[3, 2, 1]',
    'true',
    'true',
    'NILE',
    'ml',
    'ML',
  ]);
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
