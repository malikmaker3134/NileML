import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Code2,
  Lightbulb,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { NILEML_TUTORIALS, type TutorialLesson } from '../data/tutorials';
import { runMyLang } from '../mylang/interpreter';

const STORAGE_KEY = 'nileml.tutorials.completed.v1';

interface TutorialsDrawerProps {
  open: boolean;
  onClose: () => void;
  currentCode: string;
  onLoadCode: (code: string, fileName: string) => void;
}

function loadCompleted(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function TutorialsDrawer({
  open,
  onClose,
  currentCode,
  onLoadCode,
}: TutorialsDrawerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<string[]>(() => loadCompleted());
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, [completed]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeIndex = selectedId
    ? NILEML_TUTORIALS.findIndex((t) => t.id === selectedId)
    : -1;
  const activeLesson: TutorialLesson | null =
    activeIndex >= 0 ? NILEML_TUTORIALS[activeIndex] : null;

  const openLesson = (lesson: TutorialLesson) => {
    setSelectedId(lesson.id);
    setShowHint(false);
    setFeedback(null);
  };

  const handleLoadStarter = (lesson: TutorialLesson) => {
    onLoadCode(lesson.starterCode, lesson.fileName);
    setFeedback(null);
  };

  const handleLoadSolution = (lesson: TutorialLesson) => {
    onLoadCode(lesson.solutionCode, lesson.fileName);
    setFeedback({ ok: true, text: 'Solution loaded into the editor. Click Check Solution to verify.' });
  };

  const handleCheck = (lesson: TutorialLesson) => {
    const res = runMyLang(currentCode);
    const checkResult = lesson.check(res);
    setFeedback({ ok: checkResult.ok, text: checkResult.feedback });
    if (checkResult.ok) {
      setCompleted((prev) => (prev.includes(lesson.id) ? prev : [...prev, lesson.id]));
    }
  };

  const handleResetProgress = () => {
    setCompleted([]);
    setFeedback(null);
  };

  return (
    <aside
      role="dialog"
      aria-label="NileML Tutorials"
      data-testid="tutorials-drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[400px] lg:static lg:z-auto lg:w-[390px] lg:max-w-none lg:shrink-0 lg:h-full bg-surface border-l border-line flex flex-col shadow-2xl shadow-black/50 lg:shadow-none"
    >
      {/* Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-line shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {activeLesson && (
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setFeedback(null);
                setShowHint(false);
              }}
              aria-label="Back to all tutorials"
              className="p-1 text-[#8b98a8] hover:text-[#f1f5f9] hover:bg-surface-elevated rounded-md transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <h2 className="font-display text-base font-semibold text-[#f1f5f9] truncate">
            {activeLesson ? activeLesson.title : 'Tutorials'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tutorials"
          className="p-1.5 text-[#8b98a8] hover:text-[#f1f5f9] hover:bg-surface-elevated rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      {!activeLesson ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#9aa7b8]">
            <span className="tabular-nums">
              {completed.length} of {NILEML_TUTORIALS.length} lessons completed
            </span>
            {completed.length > 0 && (
              <button
                type="button"
                onClick={handleResetProgress}
                className="inline-flex items-center gap-1 text-[#8492a6] hover:text-[#e6edf3] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          <div className="divide-y divide-line border-t border-b border-line">
            {NILEML_TUTORIALS.map((lesson, idx) => {
              const done = completed.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => openLesson(lesson)}
                  className="w-full py-3.5 text-left flex items-start gap-3 hover:bg-surface-elevated/60 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                >
                  {done ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#86efac] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-[#4f5d70] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#e6edf3]">
                        {idx + 1}. {lesson.title}
                      </span>
                    </div>
                    <p className="text-xs text-[#8b98a8] mt-0.5 leading-relaxed">
                      {lesson.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="flex items-center justify-between text-xs text-[#8b98a8]">
              <span className="tabular-nums">
                Lesson {activeIndex + 1} of {NILEML_TUTORIALS.length}
              </span>
              {completed.includes(activeLesson.id) && (
                <span className="inline-flex items-center gap-1 text-[#86efac] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Completed
                </span>
              )}
            </div>

            <div className="space-y-2.5 text-[13.5px] text-[#cbd5e1] leading-relaxed">
              {activeLesson.explanation.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#8492a6]">Syntax example</div>
              <pre className="m-0 rounded-lg border border-line bg-canvas px-3.5 py-3 font-mono text-[12.5px] leading-[19px] text-[#e2e8f0] overflow-x-auto">
                {activeLesson.syntaxExample}
              </pre>
            </div>

            <div className="rounded-xl border border-line-strong bg-surface-elevated/60 p-4 space-y-3">
              <div className="text-xs font-semibold text-accent uppercase tracking-wider">
                Try it
              </div>
              <p className="text-[13.5px] text-[#f1f5f9] leading-relaxed">
                {activeLesson.challenge}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleLoadStarter(activeLesson)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#e2e8f0] bg-canvas border border-line rounded-lg hover:border-line-strong transition-colors cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Load Starter
                </button>
                <button
                  type="button"
                  onClick={() => handleCheck(activeLesson)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0b0f14] bg-accent rounded-lg hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  Check Solution
                </button>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                    feedback.ok
                      ? 'border-[#86efac]/35 bg-[#86efac]/10 text-[#bbf7d0]'
                      : 'border-[#f87171]/35 bg-[#f87171]/10 text-[#fecaca]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center gap-4 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 text-[#9aa7b8] hover:text-[#f1f5f9] transition-colors cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  {showHint ? 'Hide hint' : 'Show hint'}
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSolution(activeLesson)}
                  className="text-[#9aa7b8] hover:text-[#f1f5f9] transition-colors cursor-pointer"
                >
                  Show solution
                </button>
              </div>

              {showHint && (
                <p className="text-xs text-[#fcd34d] leading-relaxed pt-1 border-t border-line/70">
                  {activeLesson.hint}
                </p>
              )}
            </div>
          </div>

          {/* Footer pagination */}
          <div className="h-14 px-5 flex items-center justify-between border-t border-line bg-[#0e131a] shrink-0">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => openLesson(NILEML_TUTORIALS[activeIndex - 1])}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#cbd5e1] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={activeIndex >= NILEML_TUTORIALS.length - 1}
              onClick={() => openLesson(NILEML_TUTORIALS[activeIndex + 1])}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Next lesson
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
