import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ReferenceDrawerProps {
  open: boolean;
  onClose: () => void;
  onInsertSnippet: (snippet: string) => void;
}

const SYNTAX_RULES = [
  {
    title: 'Comments',
    description: 'Use // for single-line notes or /* ... */ for block comments.',
    snippet: '// Single-line comment\n/* Block comment */',
  },
  {
    title: 'Variables, Types & Constants',
    description: 'Declare with let, const, or C++ types (int, double, string, bool). Update with =, +=, -=, *=, /=, %=, ++, or --.',
    snippet: 'const int MAX = 100\ndouble rate = 1.5\nstring name = "Alex"\nbool active = true',
  },
  {
    title: 'Output (say & cout)',
    description: 'Print with say or stream values with cout << ... << endl.',
    snippet: 'let score = 42\nsay "Score: " + score\ncout << "Score: " << score << endl',
  },
  {
    title: 'Structs, Classes & Enums',
    description: 'Group fields and fn methods with struct or class using this. Define immutable constants with enum.',
    snippet: 'enum Rank { NEW = 1, PRO = 2 }\nstruct Point {\n  int x = 0\n  int y = 0\n  fn dist2() { return this.x * this.x + this.y * this.y }\n}\nlet p = Point(3, 4)\ncout << p.dist2() << endl',
  },
  {
    title: 'Functions',
    description: 'Define reusable functions with fn, parameters, return values, and recursion. Use { ... } or end.',
    snippet: 'fn add(a, b) {\n  return a + b\n}\nsay add(3, 7)',
  },
  {
    title: 'For, Range For, While & Do-While',
    description: 'Supports C++-style for, range-based for (let x : arr), while, do..while, repeat, plus break and continue.',
    snippet: 'let nums = [10, 20, 30]\nfor (let n : nums) {\n  say n\n}\nlet k = 1\ndo {\n  k--\n} while (k > 0)',
  },
  {
    title: 'If, Switch & Ternary',
    description: 'Use if/else if/else, switch/case/default with break, and cond ? a : b. Operators: ==, !=, >, <, >=, <=, &&, ||, !.',
    snippet: 'let tag = score >= 50 ? "Pass" : "Retry"\nswitch (tag) {\n  case "Pass":\n    say "Nice!"\n    break\n  default:\n    say "Keep going"\n}',
  },
  {
    title: 'Arrays & Built-ins',
    description: 'Lists use [...] with 0-based indexing. Built-ins: len, push, pop, sort, reverse, contains, toUpper, toLower, substr, sqrt, abs, floor, ceil, round, min, max, pow.',
    snippet: 'let nums = [9, 4, 16]\nlet ordered = sort(nums)\nsay toUpper("ok") + " " + contains(ordered, 9)',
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
            Language Reference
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
            Click <span className="text-[#e2e8f0] font-medium">Insert</span> on any rule below to
            append the snippet to the bottom of your editor.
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
