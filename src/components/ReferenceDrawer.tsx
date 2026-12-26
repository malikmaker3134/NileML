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
    title: 'Variables & Constants',
    description: 'Declare with let or const. Update existing let variables with =, +=, -=, *=, /=, %=, ++, or --.',
    snippet: 'const PI = 3.14159\nlet count = 1\ncount += 4\ncount++',
  },
  {
    title: 'Functions',
    description: 'Define reusable functions with fn, parameters, return values, and recursion. Use { ... } or end.',
    snippet: 'fn add(a, b) {\n  return a + b\n}\nsay add(3, 7)',
  },
  {
    title: 'For, While & Repeat Loops',
    description: 'Supports C++-style for/while loops, classic repeat loops, plus break and continue.',
    snippet: 'for (let i = 0; i < 4; i++) {\n  if (i == 2) { continue }\n  say "i = " + i\n}',
  },
  {
    title: 'Conditionals & Logic',
    description: 'Compare with ==, !=, >, <, >=, <= and combine with &&, ||, !. Supports else if and { } or end.',
    snippet: 'if (score >= 90 && !done) {\n  say "A"\n} else if (score >= 75) {\n  say "B"\n} else {\n  say "Keep going"\n}',
  },
  {
    title: 'Arrays & Built-ins',
    description: 'Store lists with [...] and index from 0. Includes len, push, pop, sqrt, abs, floor, ceil, round, min, max, pow.',
    snippet: 'let nums = [4, 9, 16]\npush(nums, 25)\nsay "Count: " + len(nums) + ", root: " + sqrt(nums[3])',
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
