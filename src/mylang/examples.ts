export interface MyLangExample {
  id: string;
  title: string;
  summary: string;
  code: string;
}

export const DEFAULT_SAMPLE_CODE = `// Welcome to NileML!
// Classic NileML + C++-style features in one language.

const HERO = "Alex"
let score = 10
let bonus = 5

say "Hello " + HERO + "!"
say "Starting score: " + score

// Math & compound assignment (+=, ++, %)
score += bonus * 2
say "After bonus: " + score
say "Remainder of score % 6: " + (score % 6)

// Functions with parameters & return values
fn boost(base, extra) {
  return base + extra
}

// C++-style for loop with braces
for (let i = 1; i <= 3; i++) {
  score = boost(score, 10)
  say "Round " + i + " score: " + score
}

// Conditionals with >=, &&, else if
if (score >= 50 && HERO != "Guest") {
  say "Rank: Champion!"
} else if (score >= 30) {
  say "Rank: Challenger!"
} else {
  say "Rank: Beginner"
}

// Arrays & built-in functions
let badges = ["Starter", "Loop Pro"]
push(badges, "Scorer")
say "Badges (" + len(badges) + "): " + badges[0] + ", " + badges[2]`;

export const MYLANG_EXAMPLES: MyLangExample[] = [
  {
    id: 'feature-tour',
    title: 'Feature Tour',
    summary: 'Variables, const, fn, for loops, arrays, and conditionals',
    code: DEFAULT_SAMPLE_CODE,
  },
  {
    id: 'functions-recursion',
    title: 'Functions & Recursion',
    summary: 'C++-style functions, return values, and Fibonacci',
    code: `/* Recursive functions in NileML */
fn fib(n) {
  if (n <= 1) {
    return n
  }
  return fib(n - 1) + fib(n - 2)
}

say "First 8 Fibonacci numbers:"
for (let i = 0; i < 8; i++) {
  say "fib(" + i + ") = " + fib(i)
}

fn hypotenuse(a, b) {
  return sqrt(pow(a, 2) + pow(b, 2))
}

say "Hypotenuse (3, 4) = " + hypotenuse(3, 4)`,
  },
  {
    id: 'arrays-for-loop',
    title: 'For Loop & Arrays',
    summary: 'Build, iterate, and summarize a list of numbers',
    code: `// Working with arrays like C++ vectors
let scores = [78, 92, 65, 88, 95]
push(scores, 84)

let sum = 0
let highest = scores[0]

for (let i = 0; i < len(scores); i++) {
  let val = scores[i]
  sum += val
  if (val > highest) {
    highest = val
  }
}

say "Count: " + len(scores)
say "Total: " + sum
say "Average: " + round(sum / len(scores))
say "Highest: " + highest`,
  },
  {
    id: 'while-break-continue',
    title: 'While & Control Flow',
    summary: 'while loop with break, continue, modulo, and logic',
    code: `// Find the first 5 odd numbers divisible by 3
let n = 0
let found = 0

while (true) {
  n++
  if (n % 2 == 0) {
    continue
  }
  if (n % 3 == 0 && n > 0) {
    say "Match: " + n
    found++
  }
  if (found >= 5) {
    break
  }
}

say "Stopped at n = " + n`,
  },
  {
    id: 'cpp-oop-switch',
    title: 'Structs, Switch & Cout',
    summary: 'struct/class methods, enum, switch, do..while, ternary, and cout',
    code: `// More C++ features in NileML
enum Grade {
  FAIL = 0,
  PASS = 1,
  HONORS = 2
}

struct Player {
  string name = "Player"
  int score = 0

  fn addPoints(int pts) {
    this.score += pts
  }

  fn summary() {
    let label = this.score >= 80 ? "Pro" : "Rookie"
    return toUpper(this.name) + ": " + this.score + " (" + label + ")"
  }
}

let hero = Player("Alex", 40)
hero.addPoints(45)
cout << hero.summary() << endl

// Typed declarations & range-based for loop
double total = 0
int rounds = 0
let bonuses = [10, 5, 15]
for (int b : bonuses) {
  total += b
  rounds++
}

// Check list with built-ins
let sorted = sort(bonuses)
cout << "Sorted: " << sorted << " | Contains 15? " << contains(sorted, 15) << endl

// switch / case / default
let status = Grade.HONORS
switch (status) {
  case Grade.FAIL:
    cout << "Status: Try again" << endl
    break
  case Grade.PASS:
    cout << "Status: Passed" << endl
    break
  case Grade.HONORS:
    cout << "Status: Honors!" << endl
    break
  default:
    cout << "Status: Unknown" << endl
}

// do..while runs at least once
int countdown = 1
do {
  cout << "Launch in " << countdown << endl
  countdown--
} while (countdown > 0)`,
  },
  {
    id: 'times-table',
    title: 'Times Table',
    summary: 'Classic repeat loop generating multiplication rows',
    code: `// Classic NileML repeat loop
let base = 7
let n = 1

say "Times table for " + base
repeat 10 times
  let product = base * n
  say base + " x " + n + " = " + product
  n++
end`,
  },
];
