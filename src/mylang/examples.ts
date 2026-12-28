export interface MyLangExample {
  id: string;
  title: string;
  summary: string;
  code: string;
}

export const DEFAULT_SAMPLE_CODE = `// Welcome to NileML — C++ power with Python simplicity (.nml)

def boost(base, extra):
  return base + extra

const HERO = "Alex"
int score = 10
int bonus = 5

say("Hello", HERO + "!")
say("Starting score:", score)

// Compound assignment & modulo
score += bonus * 2
say("After bonus:", score)
say("Remainder of score % 6:", score % 6)

// Easy range loop (C++ for loops work too!)
for i in range(1, 4):
  score = boost(score, 10)
  say("Round", i, "score:", score)

// Conditionals with elif / else
if score >= 50 && HERO != "Guest":
  cout << "Rank: Champion!" << endl
elif score >= 30:
  cout << "Rank: Challenger!" << endl
else:
  cout << "Rank: Beginner" << endl

// Vectors / lists — use .append() or .push_back()
vector<string> badges = {"Starter", "Loop Pro"}
badges.append("Scorer")
say("Badges (" + str(len(badges)) + "):", badges[0] + ",", badges[2])`;

export const MYLANG_EXAMPLES: MyLangExample[] = [
  {
    id: 'feature-tour',
    title: 'Hello NileML Tour',
    summary: 'Zero boilerplate: types, functions, range loops, elif, and vectors',
    code: DEFAULT_SAMPLE_CODE,
  },
  {
    id: 'functions-recursion',
    title: 'Functions & Recursion',
    summary: 'def or typed C++ functions, defaults, recursion, and math built-ins',
    code: `// Zero boilerplate — write functions and run!

def fib(n):
  if n <= 1:
    return n
  return fib(n - 1) + fib(n - 2)

double hypotenuse(double a, double b) {
  return sqrt(pow(a, 2) + pow(b, 2));
}

def greetScore(base, bonus = 10):
  return base + bonus

say("First 8 Fibonacci numbers:")
for i in range(8):
  say("fib(" + str(i) + ") =", fib(i))

say("Hypotenuse (3, 4) =", hypotenuse(3, 4))
say("Score with default bonus =", greetScore(50))`,
  },
  {
    id: 'vectors-and-algorithms',
    title: 'Vectors & STL Algorithms',
    summary: 'vector, .append(), sort with lambda, accumulate, and "in" checks',
    code: `vector<int> scores = {78, 92, 65, 88, 95}
scores.append(84)

int total = accumulate(scores, 0)
int highest = max_element(scores)
int lowest = min_element(scores)

say("Count:", len(scores))
say("Total:", total)
say("Average:", round(total / len(scores)))
say("Range:", lowest, "-", highest)

if 95 in scores:
  say("Found top score 95!")

auto desc = [](int a, int b) { return a > b; };
sort(scores, desc)
say("Sorted desc:", scores)`,
  },
  {
    id: 'while-break-continue',
    title: 'Control Flow & Bitwise',
    summary: 'while, do..while, break, continue, and bitwise ops',
    code: `// Find the first 5 odd numbers divisible by 3
int n = 0
int found = 0

while true:
  n++
  if n % 2 == 0:
    continue
  if n % 3 == 0 && n > 0:
    say("Match:", n)
    found++
  if found >= 5:
    break

say("Stopped at n =", n)

// Bitwise shifts, hex & binary literals
int flags = 0b0101
int mask = 0x0F
say("1 << 4 =", 1 << 4, "| flags & mask =", flags & mask)

// do..while runs at least once
int countdown = 1
do {
  say("Launch in", countdown)
  countdown--
} while (countdown > 0)`,
  },
  {
    id: 'cpp-core-suite',
    title: 'Classes, Maps & Exceptions',
    summary: 'Inheritance, virtual/override, map, set, printf, and try/catch',
    code: `namespace MathTools {
  int square(int n) {
    return n * n;
  }
}

enum class Role { User = 1, Admin = 2 };

class Animal {
public:
  string name;
  Animal(string n) : name(n) {}
  virtual string speak() const {
    return name + " makes a sound";
  }
};

class Dog : public Animal {
private:
  int tricks = 0;
public:
  Dog(string n, int t = 1) : Animal(n), tricks(t) {}
  string speak() const override {
    return name + " barks! (" + str(tricks) + " tricks)";
  }
};

Dog pet("Rex", 4)
say(pet.speak())
say("square(6) =", MathTools::square(6))

// Map + Python-style key/value loop
map<string, int> scores = {{"Alex", 90}, {"Sara", 95}}
scores["Omar"] = 88
for k, v in scores:
  printf("  %-5s -> %d\\n", k, v)

// Set, casts & sizeof
set<int> uniq = {3, 1, 3, 2}
uniq.add(4)
say("Unique count:", len(uniq))
say("static_cast<int>(9.8) =", static_cast<int>(9.8), "| sizeof(double) =", sizeof(double))

// Exceptions
try {
  throw runtime_error("Demo error caught cleanly!");
} catch (const string& err) {
  say("Caught:", err)
}

Role r = Role::Admin
say("Role:", r == Role::Admin ? "Admin" : "User")`,
  },
  {
    id: 'stack-queue-pairs',
    title: 'Stack, Queue & Structs',
    summary: 'STL stack, queue, pair, struct, and switch/case',
    code: `struct Point {
  int x;
  int y;
  Point(int px = 0, int py = 0) : x(px), y(py) {}
  int dist2() const { return x * x + y * y; }
}

Point p(3, 4)
say("Point dist^2 =", p.dist2())

stack<string> undo
undo.push("Type")
undo.push("Bold")
say("Undo top:", undo.top())
undo.pop()
say("After pop:", undo.top())

queue<string> jobs
jobs.push("Build")
jobs.push("Test")
say("First job:", jobs.front())

pair<string, int> badge = make_pair("Champion", 100)
say("Pair:", badge.first, "=", badge.second)

switch (badge.second) {
  case 100:
    say("Perfect score!")
    break
  default:
    say("Keep going!")
}`,
  },
];
