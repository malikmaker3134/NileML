import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Pencil } from 'lucide-react';
import { highlightLine, type HighlightKind } from '../mylang/highlight';
import { ensureNmlFileName } from '../utils/nmlFiles';

const TOKEN_CLASSES: Record<HighlightKind, string> = {
  plain: 'text-[#e2e8f0]',
  comment: 'text-[#64748b] italic',
  keyword: 'text-[#7dd3fc] font-medium',
  string: 'text-[#86efac]',
  number: 'text-[#fcd34d]',
  operator: 'text-[#fda4af]',
  identifier: 'text-[#e2e8f0]',
  paren: 'text-[#94a3b8]',
};

interface CodeEditorProps {
  code: string;
  fileName: string;
  onRenameFile: (nextName: string) => void;
  isDragOver?: boolean;
  onChange: (nextCode: string) => void;
  onRun: () => void;
  errorLine: number | null;
  focusRequest: { line: number; seq: number } | null;
  activeLine: number;
  onActiveLineChange: (line: number) => void;
  onResetSample?: () => void;
}

export function CodeEditor({
  code,
  fileName,
  onRenameFile,
  isDragOver = false,
  onChange,
  onRun,
  errorLine,
  focusRequest,
  activeLine,
  onActiveLineChange,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(fileName);

  useEffect(() => {
    setDraftName(fileName);
  }, [fileName]);

  useEffect(() => {
    if (!isRenaming || !renameInputRef.current) return;
    const input = renameInputRef.current;
    input.focus();
    const dotIndex = input.value.toLowerCase().lastIndexOf('.nml');
    input.setSelectionRange(0, dotIndex > 0 ? dotIndex : input.value.length);
  }, [isRenaming]);

  const commitRename = () => {
    const normalized = ensureNmlFileName(draftName);
    setDraftName(normalized);
    setIsRenaming(false);
    if (normalized !== fileName) {
      onRenameFile(normalized);
    }
  };

  const cancelRename = () => {
    setDraftName(fileName);
    setIsRenaming(false);
  };

  const lines = useMemo(() => code.split('\n'), [code]);

  const highlightedLines = useMemo(
    () => lines.map((line) => highlightLine(line)),
    [lines],
  );

  // Sync scrolling between textarea, syntax-highlight layer, and line-number gutter
  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  // Update active line indicator whenever cursor moves
  const updateCursorLine = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const before = ta.value.slice(0, ta.selectionStart);
    const lineNum = before.split('\n').length;
    onActiveLineChange(lineNum);
  };

  // Focus and jump cursor to a specific line when user clicks an error diagnostic
  useEffect(() => {
    if (!focusRequest || !textareaRef.current) return;
    const ta = textareaRef.current;
    const targetLine = Math.max(1, Math.min(focusRequest.line, lines.length));
    let charOffset = 0;
    for (let i = 0; i < targetLine - 1; i++) {
      charOffset += lines[i].length + 1;
    }
    const lineEnd = charOffset + (lines[targetLine - 1]?.length ?? 0);
    ta.focus();
    ta.setSelectionRange(charOffset, lineEnd);
    const desiredScrollTop = Math.max(0, (targetLine - 4) * 22);
    ta.scrollTop = desiredScrollTop;
    syncScroll();
    onActiveLineChange(targetLine);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.seq]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onRun();
      return;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      const ta = event.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;

      if (event.shiftKey) {
        // Outdent up to 2 leading spaces on selected line(s)
        const lineStart = code.lastIndexOf('\n', start - 1) + 1;
        const selected = code.slice(lineStart, end);
        const outdented = selected.replace(/^( {1,2}|\t)/gm, '');
        const removedTotal = selected.length - outdented.length;
        if (removedTotal > 0) {
          const next = code.slice(0, lineStart) + outdented + code.slice(end);
          onChange(next);
          requestAnimationFrame(() => {
            ta.selectionStart = Math.max(lineStart, start - Math.min(2, removedTotal));
            ta.selectionEnd = Math.max(lineStart, end - removedTotal);
          });
        }
        return;
      }

      const next = code.slice(0, start) + '  ' + code.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
    }
  };

  return (
    <section
      aria-label="Code Editor"
      className="flex flex-col min-h-0 min-w-0 h-full bg-canvas"
    >
      {/* Editor pane header */}
      <div className="h-10 px-4 flex items-center justify-between gap-4 border-b border-line bg-[#0e131a] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold text-[#e2e8f0] whitespace-nowrap">Code Editor</h2>
          <span aria-hidden="true" className="text-[#4f5d70] text-xs">
            ·
          </span>
          {isRenaming ? (
            <input
              ref={renameInputRef}
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitRename();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelRename();
                }
              }}
              aria-label="File name"
              data-testid="filename-input"
              className="w-36 sm:w-44 px-2 py-0.5 text-xs font-mono text-[#f1f5f9] bg-canvas border border-accent rounded outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(fileName);
                setIsRenaming(true);
              }}
              title="Click to rename file"
              aria-label={`Rename ${fileName}`}
              data-testid="active-filename"
              className="group inline-flex items-center gap-1.5 text-xs font-mono text-[#9aa7b8] hover:text-[#e6edf3] px-1.5 py-0.5 rounded hover:bg-surface-elevated transition-colors min-w-0 max-w-[180px] sm:max-w-[220px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="truncate">{fileName}</span>
              <Pencil
                className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-[#7d8b9d] font-mono tabular-nums whitespace-nowrap shrink-0">
          <span>
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Ln {activeLine}</span>
        </div>
      </div>

      {/* Gutter + Syntax-highlighted overlay + native accessible textarea */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden bg-canvas">
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-13 py-4 pr-3 pl-2 text-right bg-[#0d1218] border-r border-line overflow-hidden select-none shrink-0 font-mono text-[13.5px] leading-[22px] tabular-nums"
        >
          {lines.map((_, idx) => {
            const lineNum = idx + 1;
            const isError = errorLine === lineNum;
            const isActive = activeLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`h-[22px] pr-0.5 rounded-sm ${
                  isError
                    ? 'text-[#f87171] font-semibold bg-[#f87171]/12'
                    : isActive
                      ? 'text-[#cbd5e1]'
                      : 'text-[#4f5d70]'
                }`}
              >
                {lineNum}
              </div>
            );
          })}
        </div>

        {/* Editable surface with pixel-aligned highlight mirror */}
        <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          <pre
            ref={highlightRef}
            aria-hidden="true"
            className="code-layer absolute inset-0 m-0 p-4 overflow-hidden pointer-events-none select-none"
          >
            {highlightedLines.map((segments, lineIdx) => {
              const lineNum = lineIdx + 1;
              const isError = errorLine === lineNum;
              const isActive = activeLine === lineNum;
              return (
                <div
                  key={lineNum}
                  className={`h-[22px] -mx-4 px-4 ${
                    isError
                      ? 'bg-[#f87171]/10'
                      : isActive
                        ? 'bg-[#17202b]/65'
                        : ''
                  }`}
                >
                  {segments.length === 0 ? (
                    <span>{'\n'}</span>
                  ) : (
                    segments.map((seg, segIdx) => (
                      <span key={segIdx} className={TOKEN_CLASSES[seg.kind]}>
                        {seg.text}
                      </span>
                    ))
                  )}
                </div>
              );
            })}
          </pre>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => {
              onChange(e.target.value);
              const before = e.target.value.slice(0, e.target.selectionStart);
              onActiveLineChange(before.split('\n').length);
            }}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            onClick={updateCursorLine}
            onKeyUp={updateCursorLine}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            aria-label="Code Editor"
            data-testid="mylang-editor"
            className="code-layer absolute inset-0 w-full h-full m-0 p-4 bg-transparent text-transparent caret-[#38bdf8] border-0 outline-none resize-none overflow-auto selection:bg-[#38bdf8]/25 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent/40"
          />
        </div>
        {isDragOver && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-canvas/85 border-2 border-dashed border-accent rounded-none pointer-events-none">
            <p className="text-sm font-medium text-[#e6edf3]">
              Drop your <span className="font-mono text-accent">.nml</span> file to open and run it
            </p>
          </div>
        )}
      </div>

      {/* Subtle footer shortcut hint */}
      <div className="h-8 px-4 flex items-center justify-between border-t border-line bg-[#0e131a] text-[11.5px] text-[#758496] shrink-0">
        <span className="truncate">Press Ctrl + Enter to run · Drop a .nml file</span>
        <span className="hidden sm:inline font-mono tabular-nums whitespace-nowrap shrink-0">
          Tab indents 2 spaces
        </span>
      </div>
    </section>
  );
}
