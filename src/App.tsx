import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { TopBar } from './components/TopBar';
import { CodeEditor } from './components/CodeEditor';
import { OutputConsole, type ConsoleTab } from './components/OutputConsole';
import { ReferenceDrawer } from './components/ReferenceDrawer';
import { TutorialsDrawer } from './components/TutorialsDrawer';
import { VsCodeModal } from './components/VsCodeModal';
import {
  DEFAULT_SAMPLE_CODE,
  MYLANG_EXAMPLES,
  type MyLangExample,
} from './mylang/examples';
import { runMyLang, type RunResult } from './mylang/interpreter';
import { ensureNmlFileName, exampleFileName, isNmlFileName } from './utils/nmlFiles';

export default function App() {
  const [code, setCode] = useState<string>(DEFAULT_SAMPLE_CODE);
  const [fileName, setFileName] = useState<string>('program.nml');
  const [activeExampleId, setActiveExampleId] = useState<string | null>('feature-tour');
  const [result, setResult] = useState<RunResult | null>(() => runMyLang(DEFAULT_SAMPLE_CODE));
  const [cleared, setCleared] = useState<boolean>(false);
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>('output');
  const [activeLine, setActiveLine] = useState<number>(1);
  const [focusRequest, setFocusRequest] = useState<{ line: number; seq: number } | null>(null);
  const [referenceOpen, setReferenceOpen] = useState<boolean>(false);
  const [tutorialsOpen, setTutorialsOpen] = useState<boolean>(false);
  const [vsCodeOpen, setVsCodeOpen] = useState<boolean>(false);
  const [splitPercent, setSplitPercent] = useState<number>(52);
  const [notice, setNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const mainRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDraggingRef = useRef<boolean>(false);
  const noticeTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef<number>(0);

  const showNotice = useCallback((message: string, isError = false) => {
    setNotice({ message, isError });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3000);
  }, []);

  const handleRun = useCallback((sourceOverride?: string) => {
    const source = typeof sourceOverride === 'string' ? sourceOverride : code;
    const nextResult = runMyLang(source);
    setResult(nextResult);
    setCleared(false);
    setConsoleTab('output');
  }, [code]);

  const handleClear = useCallback(() => {
    setCleared(true);
    setResult(null);
    setConsoleTab('output');
  }, []);

  const handleCodeChange = useCallback((nextCode: string) => {
    setCode(nextCode);
    const matching = MYLANG_EXAMPLES.find((ex) => ex.code === nextCode);
    setActiveExampleId(matching ? matching.id : null);
  }, []);

  const handleSelectExample = useCallback((example: MyLangExample) => {
    setCode(example.code);
    setFileName(exampleFileName(example.id));
    setActiveExampleId(example.id);
    setActiveLine(1);
    setResult(runMyLang(example.code));
    setCleared(false);
    setConsoleTab('output');
  }, []);

  const handleJumpToLine = useCallback((line: number) => {
    setFocusRequest((prev) => ({ line, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleInsertSnippet = useCallback((snippet: string) => {
    setCode((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed.length === 0 ? snippet : `${trimmed}\n\n${snippet}`;
    });
    setActiveExampleId(null);
    setReferenceOpen(false);
  }, []);

  const handleLoadTutorialCode = useCallback((nextCode: string, nextFileName: string) => {
    setCode(nextCode);
    setFileName(ensureNmlFileName(nextFileName));
    setActiveExampleId(null);
    setActiveLine(1);
    setResult(runMyLang(nextCode));
    setCleared(false);
    setConsoleTab('output');
  }, []);

  const loadNmlFile = useCallback(async (file: File) => {
    if (!isNmlFileName(file.name)) {
      showNotice(`Please choose a .nml file (got "${file.name}").`, true);
      return;
    }
    try {
      const content = await file.text();
      const safeName = ensureNmlFileName(file.name);
      setCode(content);
      setFileName(safeName);
      setActiveExampleId(null);
      setActiveLine(1);
      setResult(runMyLang(content));
      setCleared(false);
      setConsoleTab('output');
      showNotice(`Loaded and ran ${safeName}`);
    } catch {
      showNotice('Could not read that .nml file.', true);
    }
  }, [showNotice]);

  const handleOpenNmlClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void loadNmlFile(file);
    }
  }, [loadNmlFile]);

  const handleRenameFile = useCallback((nextName: string) => {
    const normalized = ensureNmlFileName(nextName);
    setFileName(normalized);
    showNotice(`Renamed file to ${normalized}`);
  }, [showNotice]);

  const handleSaveNml = useCallback(() => {
    const downloadName = ensureNmlFileName(fileName);
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = downloadName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    showNotice(`Saved ${downloadName}`);
  }, [code, fileName, showNotice]);

  const handleDragEnter = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  }, []);

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void loadNmlFile(file);
    }
  }, [loadNmlFile]);

  // Drag-to-resize split panes on desktop
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!isDraggingRef.current || !mainRef.current) return;
      const rect = mainRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((event.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(72, Math.max(28, pct)));
    };
    const handlePointerUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const startDragging = () => {
    isDraggingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const errorLine = !cleared && result?.error ? result.error.line : null;

  return (
    <div
      className="h-screen flex flex-col bg-canvas text-[#e6edf3] overflow-hidden"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".nml"
        onChange={handleFileInputChange}
        aria-label="Open .nml file"
        data-testid="nml-file-input"
        className="hidden"
      />

      <TopBar
        activeExampleId={activeExampleId}
        onSelectExample={handleSelectExample}
        onOpenTutorials={() => {
          setReferenceOpen(false);
          setTutorialsOpen(true);
        }}
        onOpenReference={() => {
          setTutorialsOpen(false);
          setReferenceOpen(true);
        }}
        onOpenNml={handleOpenNmlClick}
        onSaveNml={handleSaveNml}
        onOpenVsCode={() => setVsCodeOpen(true)}
        onClear={handleClear}
        onRun={() => handleRun()}
      />

      {/* Compact secondary row only on mobile where header nav links collapse */}
      <div className="flex md:hidden items-center gap-4 px-4 h-10 bg-surface border-b border-line text-xs font-medium text-[#9aa7b8] shrink-0 overflow-x-auto">
        <button
          type="button"
          onClick={() => handleSelectExample(MYLANG_EXAMPLES[0])}
          className="hover:text-[#e6edf3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sample
        </button>
        <button
          type="button"
          onClick={() => {
            setReferenceOpen(false);
            setTutorialsOpen(true);
          }}
          className="hover:text-[#e6edf3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Tutorials
        </button>
        <button
          type="button"
          onClick={() => {
            setTutorialsOpen(false);
            setReferenceOpen(true);
          }}
          className="hover:text-[#e6edf3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Reference
        </button>
        <button
          type="button"
          onClick={handleOpenNmlClick}
          className="hover:text-[#e6edf3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open .nml
        </button>
        <button
          type="button"
          onClick={handleSaveNml}
          className="hover:text-[#e6edf3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Save .nml
        </button>
        <button
          type="button"
          onClick={() => setVsCodeOpen(true)}
          className="hover:text-[#e6edf3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          VS Code
        </button>
      </div>

      {/* Main Split Workspace: Editor + Output Console + optional docked Tutorials panel */}
      <main className="flex-1 min-h-0 flex flex-row overflow-hidden">
        <div
          ref={mainRef}
          className="flex-1 min-w-0 min-h-0 flex flex-col md:flex-row overflow-hidden"
        >
          <div
            className="flex flex-col min-h-0 min-w-0 h-1/2 md:h-full md:shrink-0 border-b md:border-b-0 border-line"
            style={{ flexBasis: `${splitPercent}%` }}
          >
            <CodeEditor
              code={code}
              fileName={fileName}
              onRenameFile={handleRenameFile}
              isDragOver={isDragOver}
              onChange={handleCodeChange}
              onRun={() => handleRun()}
              errorLine={errorLine}
              focusRequest={focusRequest}
              activeLine={activeLine}
              onActiveLineChange={setActiveLine}
            />
          </div>

          {/* Desktop Resizable Divider */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize editor and console panes"
            aria-valuemin={28}
            aria-valuemax={72}
            aria-valuenow={Math.round(splitPercent)}
            tabIndex={0}
            onPointerDown={startDragging}
            onDoubleClick={() => setSplitPercent(50)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSplitPercent((p) => Math.max(28, p - 2));
              if (e.key === 'ArrowRight') setSplitPercent((p) => Math.min(72, p + 2));
            }}
            className="hidden md:flex w-1.5 -ml-[3px] -mr-[3px] z-10 cursor-col-resize items-center justify-center group focus-visible:outline-none"
          >
            <div className="w-px h-full bg-line group-hover:bg-accent/70 group-focus-visible:bg-accent transition-colors" />
          </div>

          <div className="flex flex-col flex-1 min-h-0 min-w-0 h-1/2 md:h-full">
            <OutputConsole
              result={result}
              cleared={cleared}
              activeTab={consoleTab}
              onTabChange={setConsoleTab}
              onJumpToLine={handleJumpToLine}
              onRun={() => handleRun()}
            />
          </div>
        </div>

        <TutorialsDrawer
          open={tutorialsOpen}
          onClose={() => setTutorialsOpen(false)}
          currentCode={code}
          onLoadCode={handleLoadTutorialCode}
        />
      </main>

      <ReferenceDrawer
        open={referenceOpen}
        onClose={() => setReferenceOpen(false)}
        onInsertSnippet={handleInsertSnippet}
      />

      <VsCodeModal
        open={vsCodeOpen}
        onClose={() => setVsCodeOpen(false)}
        onDownloaded={() => showNotice('Downloaded nileml-vscode-extension.zip')}
      />

      {notice && (
        <div
          role={notice.isError ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed bottom-12 right-5 px-4 py-2.5 rounded-lg border text-xs font-medium shadow-xl shadow-black/40 z-50 ${
            notice.isError
              ? 'bg-[#2a1619] border-[#f87171]/40 text-[#fecaca]'
              : 'bg-surface-elevated border-line-strong text-[#e6edf3]'
          }`}
        >
          {notice.message}
        </div>
      )}
    </div>
  );
}
