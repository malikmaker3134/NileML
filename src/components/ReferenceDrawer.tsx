import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ReferenceDrawerProps {
  open: boolean;
  onClose: () => void;
  onInsertSnippet: (snippet: string) => void;
}

const SYNTAX_RULES = [
  {
    title: 'Zero-Boilerplate Output (say, print & cout)',
    description:
      'No #include, using namespace std;, or main() needed. Output with say(...) or print(...) (they work identically, with or without parentheses), cout << ... << endl, or printf().',
    snippet:
      'say("Hello, NileML!", 42)\nprint("Same as say!")\ncout << "Score: " << 100 << endl\nprintf("Hex=%x\\n", 255)',
  },
  {
    title: 'Variables, Types & Constants',
    description:
      'Declare variables with C++ types (int, double, string, bool, auto) or let / const. Semicolons are optional! Supports 0xFF hex, 0b1010 binary, static_cast<int>(x), and sizeof().',
    snippet:
      'const MAX = 100\nint score = 42\ndouble rate = 1.5\nstring name = "Alex"\nbool active = true',
  },
  {
    title: 'Easy Loops (for..in, range & C++ for)',
    description:
      'Iterate with Python-style for i in range(1, 5): or for x in items:, or C++ for (int i = 0; i < 5; i++), while, do..while, break, and continue.',
    snippet:
      'for i in range(1, 4):\n  say("Step", i)\n\nfor (int j = 0; j < 3; j++) {\n  say("C++", j)\n}',
  },
  {
    title: 'Conditions (if, elif, else & in)',
    description:
      'Write blocks with colons (: + indentation) or curly braces { ... }. Chain branches with elif or else if, check membership with "in" / "not in", or use switch and ternary ? :.',
    snippet:
      'int score = 85\nif score >= 90:\n  say("A")\nelif score >= 80:\n  say("B")\nelse:\n  say("C")',
  },
  {
    title: 'Functions (def & Typed C++) & Lambdas',
    description:
      'Define functions with def name(a, b): or C++ types like int add(int a, int b = 10) { ... }. Supports overloading, recursion, and lambdas [cap](args){ ... }.',
    snippet:
      'def add(a, b = 10):\n  return a + b\n\nauto mul = [](int x, int y) { return x * y; }\nsay(add(5), mul(3, 4))',
  },
  {
    title: 'Vectors, Maps, Sets & Algorithms',
    description:
      'Use vector, map, set, pair, stack, queue with .append(), .push_back(), len(), .size(), sort(), reverse(), accumulate(), min_element(), max_element(), and "item in container".',
    snippet:
      'vector<int> v = {4, 1, 3, 2}\nv.append(5)\nsort(v)\nsay(v, "has 3:", 3 in v)',
  },
  {
    title: 'Classes, Inheritance & Enum Class',
    description:
      'Build OOP types with class / struct, constructors (: field(arg)), public:/private:, inheritance (: public Base), virtual/override, this->, and enum class.',
    snippet:
      'class Animal {\npublic:\n  string name;\n  Animal(string n) : name(n) {}\n  virtual string speak() const { return name + " speaks"; }\n}\nAnimal a("Milo")\nsay(a.speak())',
  },
  {
    title: 'Exceptions, Assert & Swap',
    description:
      'Handle errors with try / catch / throw, verify conditions with assert, and exchange values with swap(a, b).',
    snippet:
      'try {\n  throw runtime_error("Oops")\n} catch (const string& e) {\n  say("Caught:", e)\n}\nint a = 1, b = 2\nswap(a, b)\nassert a == 2, "Swap failed"',
  },
  {
    title: 'Math, Strings & Utilities',
    description:
      'Math: sqrt, abs, pow, gcd, lcm, round, floor, ceil, clamp, min, max, randInt. Text: str(), stoi, stod, trim, split, join, replace, substr, toUpper, toLower.',
    snippet:
      'say("gcd =", gcd(12, 18), "num =", stoi("42"))\nsay(join(split(trim(" a,b,c "), ","), " | "))',
  },
  {
    title: 'Classic & Optional C++ Extras',
    description:
      'NileML also runs classic keywords (fn, repeat N times ... end) and optional C++ wrappers (int main(), namespaces, #define, typedef) whenever you paste them.',
    snippet: 'namespace Math { int dbl(int n) { return n * 2; } }\nsay(Math::dbl(6))',
  },
];

export function ReferenceDrawer({ open, onClose, onInsertSnippet }: ReferenceDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="NileML Language Reference"
        className="w-full max-w-md h-full bg-surface border-l border-line flex flex-col shadow-2xl shadow-black/60"
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-line shrink-0">
          <h2 className="font-display text-base font-semibold text-[#f1f5f9]">
            NileML Reference
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference"
            className="p-1.5 text-[#8b98a8] hover:text-[#f1f5f9] hover:bg-surface-elevated rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <p className="text-xs text-[#9aa7b8] leading-relaxed">
            NileML combines C++ power with Python simplicity — no{' '}
            <code className="font-mono text-[#e2e8f0]">#include</code> or{' '}
            <code className="font-mono text-[#e2e8f0]">using namespace std</code> needed. Click{' '}
            <span className="text-[#e2e8f0] font-medium">Insert</span> on any rule below to append
            it to your editor.
          </p>

          <div className="divide-y divide-line">
            {SYNTAX_RULES.map((rule) => (
              <div key={rule.title} className="py-4 first:pt-0 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#e6edf3]">{rule.title}</h3>
                  <button
                    type="button"
                    onClick={() => onInsertSnippet(rule.snippet)}
                    className="text-xs font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1"
                  >
                    Insert
                  </button>
                </div>
                <p className="text-xs text-[#8b98a8] leading-relaxed">{rule.description}</p>
                <pre className="m-0 rounded-lg border border-line bg-canvas px-3 py-2.5 font-mono text-[12.5px] leading-[19px] text-[#e2e8f0] overflow-x-auto">
                  {rule.snippet}
                </pre>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
