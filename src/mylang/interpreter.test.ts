import test from 'node:test';
import assert from 'node:assert/strict';
import { runMyLang, MAX_LOOP_ITERATIONS } from './interpreter';
import { DEFAULT_SAMPLE_CODE, MYLANG_EXAMPLES } from './examples';
import { NILEML_TUTORIALS } from '../data/tutorials';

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

test('supports clear, assert, swap, and stop/exit commands', () => {
  const result = runMyLang(`
    say "temp"
    clear
    let a = 1
    let b = 2
    swap a, b
    assert a == 2 && b == 1, "Swap should exchange values"
    swap(a, b)
    say a + "," + b
    exit "All done"
    say "should not print"
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['1,2', 'All done']);

  const assertFail = runMyLang('assert 2 + 2 == 5, "Math broke"');
  assert.equal(assertFail.ok, false);
  assert.equal(assertFail.error?.message, 'Math broke');

  const swapConst = runMyLang(`
    const X = 1
    let y = 2
    swap X, y
  `);
  assert.equal(swapConst.ok, false);
  assert.match(swapConst.error?.message ?? '', /constant/i);
});

test('supports new math, random, string, array, range, and typeOf built-ins', () => {
  const result = runMyLang(`
    let nums = range(1, 5)
    say sum(nums)
    say avg(nums)
    say clamp(150, 0, 100)
    say round(pi() * 100)
    say trim("  hi  ")
    say replace("foo bar foo", "foo", "baz")
    say join(split("a,b,c", ","), "-")
    say indexOf("NileML", "ML")
    say startsWith("app.nml", "app")
    say endsWith("app.nml", ".nml")
    say charAt("Nile", 1)
    say repeatStr("x", 3)
    say slice([10, 20, 30, 40], 1, 3)
    let list = [1, 3]
    insert(list, 1, 2)
    say list
    say removeAt(list, 0)
    clearList(list)
    say len(list)
    say typeOf([1, 2])
    let r = randInt(1, 6)
    assert r >= 1 && r <= 6, "randInt out of range"
    assert random() >= 0 && random() < 1, "random out of range"
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, [
    '10',
    '2.5',
    '100',
    '314',
    'hi',
    'baz bar baz',
    'a-b-c',
    '4',
    'true',
    'true',
    'i',
    'xxx',
    '[20, 30]',
    '[1, 2, 3]',
    '1',
    '0',
    'array',
  ]);
});

test('every tutorial lesson starter parses cleanly and solution passes its checker', () => {
  for (const lesson of NILEML_TUTORIALS) {
    const starter = runMyLang(lesson.starterCode);
    assert.notEqual(
      starter.error?.phase,
      'Syntax',
      `Tutorial "${lesson.title}" starter has a syntax error: ${starter.error?.message}`,
    );

    const solved = runMyLang(lesson.solutionCode);
    assert.equal(
      solved.ok,
      true,
      `Tutorial "${lesson.title}" solution failed to run: ${solved.error?.message}`,
    );
    const check = lesson.check(solved);
    assert.equal(
      check.ok,
      true,
      `Tutorial "${lesson.title}" solution failed its own checker: ${check.feedback}`,
    );
  }
});

test('supports C++ preprocessor, namespaces, typedef/using, overloading, defaults, and int main()', () => {
  const result = runMyLang(`
    #include <iostream>
    #include <vector>
    #define BONUS 10
    using namespace std;

    namespace Math {
      int add(int a, int b) { return a + b; }
      const int OFFSET = 5;
    }

    int calc(int a) { return a + 1; }
    int calc(int a, int b) { return a * b; }
    int addBonus(int x, int bonus = 100) { return x + bonus; }

    int main() {
      using Number = int;
      Number n = Math::add(3, 4) + Math::OFFSET + BONUS;
      cout << n << "," << calc(5) << "," << calc(3, 4) << "," << addBonus(7) << endl;
      return 0;
    }
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['22,6,12,107']);
});

test('supports C++ classes, constructors, initializer lists, inheritance, override, private access, this->, and enum class', () => {
  const result = runMyLang(`
    enum class Status { Idle = 0, Running = 2 };

    class Animal {
    public:
      string name;
      Animal(string n) : name(n) {}
      virtual string speak() const {
        return name + ":sound";
      }
    };

    class Dog : public Animal {
    private:
      int tricks = 0;
    public:
      Dog(string n, int t = 2) : Animal(n), tricks(t) {}
      string speak() const override {
        return this->name + ":woof:" + to_string(tricks);
      }
      int getTricks() const { return tricks; }
    };

    Dog d("Rex", 5);
    cout << d.speak() << "," << d.getTricks() << "," << (Status::Running == 2) << endl;
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, ['Rex:woof:5,5,true']);

  const privErr = runMyLang(`
    class Box {
    private:
      int secret = 42;
    };
    Box b;
    cout << b.secret << endl;
  `);
  assert.equal(privErr.ok, false);
  assert.match(privErr.error?.message ?? '', /private/i);
});

test('supports STL vector, map, set, pair, stack, queue, structured bindings, and lambdas', () => {
  const result = runMyLang(`
    vector<int> v = {4, 1, 3, 2};
    v.push_back(5);
    auto desc = [](int a, int b) { return a > b; };
    std::sort(v, desc);
    cout << v << "|" << v.front() << "|" << v.back() << "|" << accumulate(v, 0) << endl;

    map<string, int> m = {{"a", 1}, {"b", 2}};
    m["c"] = 3;
    m["a"] += 10;
    m["b"]++;
    int total = 0;
    for (const auto& [k, val] : m) {
      total += val;
    }
    cout << total << "|" << m.contains("b") << endl;

    set<int> s = {1, 2, 2, 3};
    s.insert(4);
    cout << s.size() << "|" << s.contains(3) << endl;

    pair<int, string> p = make_pair(7, "lucky");
    cout << p.first << ":" << p.second << endl;

    stack<int> st;
    st.push(10); st.push(20);
    cout << st.top() << "," << st.pop() << "," << st.top() << endl;

    queue<int> q;
    q.push(10); q.push(20);
    cout << q.front() << "," << q.pop() << "," << q.front() << endl;
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, [
    '[5, 4, 3, 2, 1]|5|1|15',
    '17|true',
    '4|true',
    '7:lucky',
    '20,20,10',
    '10,10,20',
  ]);
});

test('supports C++ try/catch/throw, casts, sizeof, bitwise ops, hex/binary literals, printf, and cin/getline', () => {
  const result = runMyLang(`
    try {
      throw runtime_error("boom");
    } catch (const string& e) {
      cout << e << endl;
    }

    int hexVal = 0xFF;
    int binVal = 0b1010;
    int shifted = 1 << 4;
    int masked = hexVal & 0x0F;
    cout << hexVal << "," << binVal << "," << shifted << "," << masked << "," << (~0) << endl;
    cout << (true and not false) << "," << (false or true) << endl;
    cout << static_cast<int>(9.9) << "," << (int)3.7 << "," << sizeof(double) << "," << sizeof(bool) << endl;

    printf("Hex=%x Num=%04d Str=%s\\n", 255, 7, "ok");

    setInput("42\\nAlice");
    int age = 0;
    string name;
    cin >> age;
    getline(cin, name);
    cout << age << ":" << name << endl;
    cout << gcd(12, 18) << "," << lcm(4, 6) << "," << stoi("99") << endl;
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, [
    'boom',
    '255,10,16,15,-1',
    'true,true',
    '9,3,8,1',
    'Hex=ff Num=0007 Str=ok',
    '42:Alice',
    '6,12,99',
  ]);
});

test('supports Python-easy syntax (print, def, elif, for..in, colon blocks, append, str, in/not in) and omits boilerplate from samples', () => {
  assert.equal(/#include|using namespace std/.test(DEFAULT_SAMPLE_CODE), false);
  for (const ex of MYLANG_EXAMPLES) {
    assert.equal(/#include|using namespace std/.test(ex.code), false, `Example "${ex.title}" should omit #include / using namespace std`);
  }
  for (const lesson of NILEML_TUTORIALS) {
    assert.equal(/#include|using namespace std/.test(lesson.starterCode), false, `Tutorial "${lesson.title}" starter should omit #include / using namespace std`);
    assert.equal(/#include|using namespace std/.test(lesson.solutionCode), false, `Tutorial "${lesson.title}" solution should omit #include / using namespace std`);
  }

  const result = runMyLang(`
    # Python-style comment
    def grade(score):
      if score >= 90:
        return "A"
      elif score >= 80:
        return "B"
      else:
        return "C"

    class Box:
      int items = 0
      def addOne():
        this.items += 1
      def noop():
        pass

    print("Grade:", grade(85), "Str:", str(42))

    int total = 0
    for i in range(1, 5):
      total += i
    print("Sum:", total)

    vector<string> tags = {"c++"}
    tags.append("python")
    print("Has python:", "python" in tags, "No java:", "java" not in tags)

    set<int> s = {1, 2}
    s.add(3)
    print("Set size:", len(s))

    Box b
    b.addOne()
    b.noop()
    print("Box:", b.items)
    say("SayBox:", b.items)
    say "PlainSay:", 1, 2
    print "PlainPrint:", 1, 2
  `);
  assert.equal(result.ok, true, result.error?.message);
  assert.deepEqual(result.output, [
    'Grade: B Str: 42',
    'Sum: 10',
    'Has python: true No java: true',
    'Set size: 3',
    'Box: 1',
    'SayBox: 1',
    'PlainSay: 1 2',
    'PlainPrint: 1 2',
  ]);
});


