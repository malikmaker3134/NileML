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
