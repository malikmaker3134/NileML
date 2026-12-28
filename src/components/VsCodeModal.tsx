import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { buildVsCodeExtensionZip } from '../utils/vscodeExtension';

interface VsCodeModalProps {
  open: boolean;
  onClose: () => void;
  onDownloaded: () => void;
}

const INCLUDED_FEATURES = [
  'Syntax highlighting for .nml files (classic and C++-style)',
  'Run Current File button and Ctrl+Alt+N / Cmd+Alt+N shortcut',
  'Live syntax error underlines directly inside VS Code',
  'Auto-closing brackets, comments, folding, and code snippets',
  'Built-in NileML runtime with zero external dependencies',
];

export function VsCodeModal({ open, onClose, onDownloaded }: VsCodeModalProps) {
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await buildVsCodeExtensionZip();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'nileml-vscode-extension.zip';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      onDownloaded();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="NileML VS Code Extension"
        className="w-full max-w-lg rounded-xl bg-surface border border-line-strong shadow-2xl shadow-black/60 overflow-hidden"
      >
        <div className="px-6 py-4 flex items-center justify-between border-b border-line">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_65d78c1d_f5f4cb89.png"
              alt="NileML icon"
              className="w-6 h-6 rounded bg-white p-0.5 object-contain shrink-0"
            />
            <h2 className="font-display text-base font-semibold text-[#f1f5f9]">
              VS Code Extension
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close VS Code dialog"
            className="p-1.5 text-[#8b98a8] hover:text-[#f1f5f9] hover:bg-surface-elevated rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-[#cbd5e1] leading-relaxed">
            Write and run <code className="font-mono text-accent">.nml</code> files directly inside
            Visual Studio Code with syntax highlighting, snippets, and live error checks.
          </p>

          <ul className="space-y-1.5 text-xs text-[#9aa7b8] list-disc pl-5">
            {INCLUDED_FEATURES.map((item) => (
              <li key={item} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>

          <div className="border-t border-line pt-4 space-y-2">
            <h3 className="text-xs font-semibold text-[#e2e8f0]">How to install</h3>
            <ol className="space-y-1.5 text-xs text-[#9aa7b8] list-decimal pl-5 leading-relaxed">
              <li>Download and unzip the extension folder (<code className="font-mono text-[#e2e8f0]">nileml-language</code>).</li>
              <li>
                Move it to <code className="font-mono text-[#e2e8f0]">~/.vscode/extensions/nileml-language</code>{' '}
                (Windows: <code className="font-mono text-[#e2e8f0]">%USERPROFILE%\.vscode\extensions\nileml-language</code>).
              </li>
              <li>Restart VS Code, open any <code className="font-mono text-[#e2e8f0]">.nml</code> file, and press the Play button.</li>
            </ol>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#cbd5e1] bg-transparent border border-line rounded-lg hover:bg-surface-elevated transition-colors whitespace-nowrap cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0b0f14] bg-accent rounded-lg hover:bg-accent-hover disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {downloading ? 'Packaging...' : 'Download Extension (.zip)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
