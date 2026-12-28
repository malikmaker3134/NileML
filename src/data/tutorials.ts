import type { RunResult } from '../mylang/interpreter';

export interface TutorialLesson {
  id: string;
  title: string;
  summary: string;
  fileName: string;
  explanation: string[];
  syntaxExample: string;
  challenge: string;
  hint: string;
  starterCode: string;
  solutionCode: string;
  check: (result: RunResult) => { ok: boolean; feedback: string };
}

function exactOutput(
  result: RunResult,
  expected: string[],
  mismatchHint: string,
): { ok: boolean; feedback: string } {
  if (!result.ok) {
    return {
      ok: false,
      feedback: result.error
        ? `Fix the ${result.error.phase.toLowerCase()} error on line ${result.error.line}: ${result.error.message}`
        : 'Fix the error in your code and try again.',
    };
  }
  if (
    result.output.length === expected.length &&
    result.output.every((line, idx) => line === expected[idx])
  ) {
    return { ok: true, feedback: 'Great job! Your output matches the goal.' };
  }
  return {
    ok: false,
    feedback: `${mismatchHint} Got ${result.output.length === 0 ? 'no output' : JSON.stringify(result.output)}.`,
  };
}

export const NILEML_TUTORIALS: TutorialLesson[] = [
  {
    id: 'hello-output',
    title: 'Hello NileML & Output',
    summary: 'Print lines easily with say(...) or cout << endl — no boilerplate',
    fileName: 'lesson-1-hello.nml',
    explanation: [
      'NileML skips C++ header boilerplate: no #include, no using namespace std;, and no main() wrapper needed. Just write your code and run!',
      'Print with say("Hello!") (or print("Hello!") / say "Hello!" — print and say are identical) or cout << "Hello!" << endl. Lines starting with // or # are comments.',
    ],
    syntaxExample: `say("Hello, NileML!")
cout << "Score: " << 100 << endl`,
    challenge: 'Print "Hello NileML!" on line 1, and "Ready to code" on line 2.',
    hint: 'Add say("Ready to code") (or print("Ready to code")) on line 4.',
    starterCode: `// Lesson 1: Print two lines with zero boilerplate
say("Hello NileML!")

// Print "Ready to code" on the next line`,
    solutionCode: `// Lesson 1: Print two lines with zero boilerplate
say("Hello NileML!")
say("Ready to code")`,
    check: (res) =>
      exactOutput(
        res,
        ['Hello NileML!', 'Ready to code'],
        'Expected ["Hello NileML!", "Ready to code"].',
      ),
  },
  {
    id: 'variables-types-swap',
    title: 'Variables, Types & swap()',
    summary: 'Declare variables with let or C++ types (int, string) and swap values',
    fileName: 'lesson-2-variables.nml',
    explanation: [
      'Create variables with C++ types (int, double, string, bool) or quick let / const declarations.',
      'Exchange two variables in one line with swap(a, b).',
    ],
    syntaxExample: `int a = 10
int b = 25
swap(a, b)
say(a, b)`,
    challenge: 'Swap the values of left ("red") and right ("blue"), then print them separated by a space.',
    hint: 'Call swap(left, right) before the say line.',
    starterCode: `// Lesson 2: Swap two string variables
string left = "red"
string right = "blue"

// Swap left and right below

say(left, right)`,
    solutionCode: `// Lesson 2: Swap two string variables
string left = "red"
string right = "blue"

swap(left, right)

say(left, right)`,
    check: (res) =>
      exactOutput(
        res,
        ['blue red'],
        'Expected "blue red" after swapping left and right.',
      ),
  },
  {
    id: 'decisions-switch',
    title: 'If, Elif & Ternary',
    summary: 'Branch cleanly with if/elif/else, switch/case, and cond ? a : b',
    fileName: 'lesson-3-decisions.nml',
    explanation: [
      'Write conditions with Python-style colons (if score >= 50:) or C++ braces (if (score >= 50) { ... }), and chain with elif or else if.',
      'The ternary operator condition ? valueIfTrue : valueIfFalse picks between two values in one line.',
    ],
    syntaxExample: `string grade = score >= 50 ? "Pass" : "Retry"
if grade == "Pass":
  say("Well done!")
else:
  say("Try again!")`,
    challenge: 'Set tier using the ternary operator so points >= 100 gives "Gold" and lower gives "Silver". With points = 120, print "Gold".',
    hint: 'Write: string tier = points >= 100 ? "Gold" : "Silver"',
    starterCode: `// Lesson 3: Ternary operator
int points = 120
string tier = "Silver"

// Update tier so points >= 100 becomes "Gold"

say(tier)`,
    solutionCode: `// Lesson 3: Ternary operator
int points = 120
string tier = points >= 100 ? "Gold" : "Silver"

say(tier)`,
    check: (res) => exactOutput(res, ['Gold'], 'Expected "Gold" when points is 120.'),
  },
  {
    id: 'loops-and-ranges',
    title: 'For, Range & While Loops',
    summary: 'Iterate with for n in range(...), C++ for loops, or while loops',
    fileName: 'lesson-4-loops.nml',
    explanation: [
      'Loop effortlessly with Python-style for n in range(1, 6): or C++-style for (int n = 1; n <= 5; n++) { ... }.',
      'You also have while, do..while, break, and continue.',
    ],
    syntaxExample: `int total = 0
for n in range(1, 5):
  total += n
say(total) // 10`,
    challenge: 'Loop from 1 to 5 and print the total sum (1 + 2 + 3 + 4 + 5 = 15).',
    hint: 'Use for n in range(1, 6): and add total += n inside the loop.',
    starterCode: `// Lesson 4: Sum numbers 1 to 5
int total = 0

// Use a for loop from 1 to 5 to add to total

say(total)`,
    solutionCode: `// Lesson 4: Sum numbers 1 to 5
int total = 0

for n in range(1, 6):
  total += n

say(total)`,
    check: (res) => exactOutput(res, ['15'], 'Expected "15" (1 + 2 + 3 + 4 + 5).'),
  },
  {
    id: 'functions-and-assert',
    title: 'Functions, def & assert',
    summary: 'Define functions with def or C++ return types and check with assert',
    fileName: 'lesson-5-functions.nml',
    explanation: [
      'Define functions cleanly with def square(n): (Python style) or int square(int n) { ... } (C++ style).',
      'Use clamp(), sqrt(), gcd(), and assert to verify your logic.',
    ],
    syntaxExample: `def square(n):
  return n * n

assert square(4) == 16, "4 squared should be 16"`,
    challenge: 'Finish safeHealth(hp) so it returns clamp(hp, 0, 100), pass all asserts, and print "All checks passed!".',
    hint: 'Inside safeHealth, replace return hp with return clamp(hp, 0, 100).',
    starterCode: `// Lesson 5: Clamp health between 0 and 100
def safeHealth(hp):
  return hp

assert safeHealth(140) == 100, "Max health should be 100"
assert safeHealth(-20) == 0, "Min health should be 0"
assert safeHealth(55) == 55, "In-range health stays unchanged"
say("All checks passed!")`,
    solutionCode: `// Lesson 5: Clamp health between 0 and 100
def safeHealth(hp):
  return clamp(hp, 0, 100)

assert safeHealth(140) == 100, "Max health should be 100"
assert safeHealth(-20) == 0, "Min health should be 0"
assert safeHealth(55) == 55, "In-range health stays unchanged"
say("All checks passed!")`,
    check: (res) =>
      exactOutput(
        res,
        ['All checks passed!'],
        'Make sure all assert checks pass and print "All checks passed!".',
      ),
  },
  {
    id: 'lists-and-strings',
    title: 'Vectors, Lists & Sort',
    summary: 'Split text into a vector/list, sort it, and join items back together',
    fileName: 'lesson-6-vectors.nml',
    explanation: [
      'Work with vector<string> or [items] lists using .append(), .push_back(), len(), sort(), reverse(), and "item in list".',
      'Text helpers like trim(), split(), replace(), and join() make cleaning CSV text effortless.',
    ],
    syntaxExample: `vector<string> items = split(trim("  nile,code,ml  "), ",")
sort(items)
say(join(items, " - "))`,
    challenge: 'Trim csv, split on ",", sort parts with sort(parts), and print joined by " | " so output is "apple | banana | cherry".',
    hint: 'Call sort(parts) before printing join(parts, " | ").',
    starterCode: `// Lesson 6: Parse, sort, and join a list
string csv = "  cherry,apple,banana  "
vector<string> parts = split(trim(csv), ",")

// Sort parts before printing

say(join(parts, " | "))`,
    solutionCode: `// Lesson 6: Parse, sort, and join a list
string csv = "  cherry,apple,banana  "
vector<string> parts = split(trim(csv), ",")

sort(parts)

say(join(parts, " | "))`,
    check: (res) =>
      exactOutput(
        res,
        ['apple | banana | cherry'],
        'Expected "apple | banana | cherry" (don\'t forget sort(parts)!).',
      ),
  },
  {
    id: 'structs-and-enums',
    title: 'Classes, Constructors & Methods',
    summary: 'Build classes with constructors, private fields, and methods',
    fileName: 'lesson-7-classes.nml',
    explanation: [
      'Create classes and structs with constructors, public:/private: fields, methods (def or C++ typed), and inheritance.',
      'Inside a method, access fields directly (coins) or with this.coins / this->coins.',
    ],
    syntaxExample: `class Wallet {
private:
  int coins = 0;
public:
  Wallet(int c) : coins(c) {}
  void deposit(int amount) { coins += amount; }
  int balance() const { return coins; }
}`,
    challenge: 'Finish deposit(int amount) so Wallet(10) followed by w.deposit(25) prints 35.',
    hint: 'Inside deposit(int amount), add: coins += amount',
    starterCode: `// Lesson 7: Class with constructor & private field
class Wallet {
private:
  int coins = 0;
public:
  Wallet(int c) : coins(c) {}
  void deposit(int amount) {
    // Add amount to coins
  }
  int balance() const {
    return coins;
  }
}

Wallet w(10)
w.deposit(25)
say(w.balance())`,
    solutionCode: `// Lesson 7: Class with constructor & private field
class Wallet {
private:
  int coins = 0;
public:
  Wallet(int c) : coins(c) {}
  void deposit(int amount) {
    coins += amount;
  }
  int balance() const {
    return coins;
  }
}

Wallet w(10)
w.deposit(25)
say(w.balance())`,
    check: (res) =>
      exactOutput(res, ['35'], 'Expected "35" (10 starting coins + 25 deposited).'),
  },
];
