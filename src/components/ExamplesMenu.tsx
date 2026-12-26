import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MYLANG_EXAMPLES, type MyLangExample } from '../mylang/examples';

interface ExamplesMenuProps {
  activeExampleId: string | null;
  onSelectExample: (example: MyLangExample) => void;
}

export function ExamplesMenu({ activeExampleId, onSelectExample }: ExamplesMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 hover:text-[#e6edf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1 py-0.5"
      >
        Examples
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Example programs"
          className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-72 bg-surface-elevated border border-line-strong rounded-xl shadow-2xl shadow-black/50 p-1.5 z-50"
        >
          {MYLANG_EXAMPLES.map((example) => {
            const isActive = activeExampleId === example.id;
            return (
              <button
                key={example.id}
                role="menuitem"
                type="button"
                onClick={() => {
                  onSelectExample(example);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? 'bg-[#212b38] text-[#f1f5f9]'
                    : 'text-[#cbd5e1] hover:bg-[#1e2733] hover:text-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium whitespace-nowrap">{example.title}</span>
                  {isActive && (
                    <span className="text-[11px] font-medium text-accent whitespace-nowrap">
                      Loaded
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#8b98a8] mt-0.5 leading-snug">{example.summary}</p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
