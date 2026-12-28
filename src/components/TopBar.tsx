import { Play, Trash2 } from 'lucide-react';
import { ExamplesMenu } from './ExamplesMenu';
import type { MyLangExample } from '../mylang/examples';

interface TopBarProps {
  activeExampleId: string | null;
  onSelectExample: (example: MyLangExample) => void;
  onOpenTutorials: () => void;
  onOpenReference: () => void;
  onOpenNml: () => void;
  onSaveNml: () => void;
  onOpenVsCode: () => void;
  onClear: () => void;
  onRun: () => void;
}

export function TopBar({
  activeExampleId,
  onSelectExample,
  onOpenTutorials,
  onOpenReference,
  onOpenNml,
  onSaveNml,
  onOpenVsCode,
  onClear,
  onRun,
}: TopBarProps) {
  return (
    <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 bg-surface border-b border-line shrink-0">
      {/* Zone 1: Brand icon and wordmark */}
      <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src="/assets/aistudio/image_65d78c1d_f5f4cb89.png"
          alt="NileML icon"
          className="w-7 h-7 rounded-md bg-white p-0.5 object-contain shrink-0"
        />
        <span className="font-display text-lg font-bold tracking-tight text-[#e6edf3]">
          NileML
        </span>
      </div>

      {/* Zone 2: Quiet single-line navigation links */}
      <nav
        aria-label="Workspace actions"
        className="hidden md:flex items-center gap-6 text-sm font-medium text-[#9aa7b8]"
      >
        <ExamplesMenu activeExampleId={activeExampleId} onSelectExample={onSelectExample} />
        <button
          type="button"
          onClick={onOpenTutorials}
          className="hover:text-[#e6edf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1 py-0.5"
        >
          Tutorials
        </button>
        <button
          type="button"
          onClick={onOpenReference}
          className="hover:text-[#e6edf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1 py-0.5"
        >
          Reference
        </button>
        <button
          type="button"
          onClick={onOpenNml}
          className="hover:text-[#e6edf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1 py-0.5"
        >
          Open .nml
        </button>
        <button
          type="button"
          onClick={onSaveNml}
          className="hover:text-[#e6edf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1 py-0.5"
        >
          Save .nml
        </button>
        <button
          type="button"
          onClick={onOpenVsCode}
          className="hover:text-[#e6edf3] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1 py-0.5"
        >
          VS Code
        </button>
      </nav>

      {/* Zone 3: Clear & Run Code buttons at the top */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-[13px] font-medium text-[#cbd5e1] bg-transparent border border-line rounded-lg hover:bg-surface-elevated hover:border-line-strong hover:text-[#f1f5f9] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          Clear
        </button>
        <button
          type="button"
          onClick={onRun}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-[13px] font-semibold text-[#0b0f14] bg-accent rounded-lg hover:bg-accent-hover active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          Run Code
        </button>
      </div>
    </header>
  );
}
