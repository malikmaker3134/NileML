import { useState } from 'react';
import { AlertCircle, ArrowUpRight, Copy, Check, Terminal } from 'lucide-react';
import { formatValue, type RunResult } from '../mylang/interpreter';

export type ConsoleTab = 'output' | 'variables';

interface OutputConsoleProps {
  result: RunResult | null;
  cleared: boolean;
  activeTab: ConsoleTab;
  onTabChange: (tab: ConsoleTab) => void;
  onJumpToLine: (line: number) => void;
  onRun: () => void;
}

export function OutputConsole({
  result,
  cleared,
  activeTab,
  onTabChange,
  onJumpToLine,
  onRun,
}: OutputConsoleProps) {
  const [copied, setCopied] = useState(false);

  const outputLines = result?.output ?? [];
  const variables = result?.variables ?? [];
  const error = result?.error ?? null;

  const handleCopyOutput = async () => {
    if (outputLines.length === 0) return;
    try {
      await navigator.clipboard.writeText(outputLines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <section
      aria-label="Output Console"
      className="flex flex-col min-h-0 min-w-0 h-full bg-surface"
    >
      {/* Console pane header with interactive Output / Variables segmented control */}
      <div className="h-10 px-4 flex items-center justify-between gap-3 border-b border-line bg-[#0e131a] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-xs font-semibold text-[#e2e8f0] whitespace-nowrap">Output Console</h2>
          <div
            role="tablist"
            aria-label="Console view"
            className="flex items-center gap-0.5 p-0.5 rounded-md bg-canvas border border-line"
          >
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'output'}
              onClick={() => onTabChange('output')}
              className={`px-2 py-0.5 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'output'
                  ? 'bg-surface-elevated text-[#f1f5f9]'
                  : 'text-[#8492a6] hover:text-[#cbd5e1]'
              }`}
            >
              Output
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={activeTab === 'variables'}
              onClick={() => onTabChange('variables')}
              className={`px-2 py-0.5 text-[11.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'variables'
                  ? 'bg-surface-elevated text-[#f1f5f9]'
                  : 'text-[#8492a6] hover:text-[#cbd5e1]'
              }`}
            >
              Variables
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {activeTab === 'output' && !cleared && outputLines.length > 0 && (
            <button
              type="button"
              onClick={handleCopyOutput}
              aria-label="Copy console output"
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#8b98a8] hover:text-[#e6edf3] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm px-1"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#86efac]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Console body */}
      <div
        role="tabpanel"
        aria-label={activeTab === 'output' ? 'Printed output' : 'Variables state'}
        className="flex-1 min-h-0 overflow-auto p-4 sm:p-5"
        data-testid="mylang-console"
      >
        {cleared ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
            <Terminal className="w-6 h-6 text-[#4f5d70] mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-[#cbd5e1]">Console cleared</p>
            <p className="text-xs text-[#7d8b9d] mt-1 max-w-xs leading-relaxed">
              Edit your NileML (.nml) code on the left or open a .nml file, then click Run Code to
              see the output here.
            </p>
            <button
              type="button"
              onClick={onRun}
              className="mt-4 px-3.5 py-1.5 text-xs font-medium text-[#e2e8f0] bg-surface-elevated border border-line-strong rounded-lg hover:bg-[#1f2936] transition-colors cursor-pointer whitespace-nowrap"
            >
              Run Code
            </button>
          </div>
        ) : activeTab === 'output' ? (
          <div className="space-y-4">
            {/* Printed lines */}
            {outputLines.length > 0 && (
              <div role="log" aria-live="polite" className="font-mono text-[13.5px] leading-[23px]">
                {outputLines.map((line, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-4 py-0.5 px-2 -mx-2 rounded hover:bg-[#171f2a]/70 transition-colors"
                  >
                    <span
                      aria-hidden="true"
                      className="w-7 text-right text-[12px] leading-[23px] text-[#4f5d70] select-none shrink-0 tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <span className="text-[#e6edf3] whitespace-pre-wrap break-words min-w-0 flex-1">
                      {line}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {result?.outputTruncated && (
              <p className="text-xs text-[#fcd34d] font-sans border border-[#fcd34d]/25 bg-[#fcd34d]/5 rounded-lg px-3 py-2">
                Output was capped at 10,000 lines to keep your browser responsive.
              </p>
            )}

            {/* Beginner-friendly Error Card */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#f87171]/35 bg-[#f87171]/[0.07] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#f87171]">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-sm font-semibold">
                      {error.phase} Error
                    </span>
                    <span className="text-xs text-[#fca5a5] font-mono tabular-nums">
                      · Line {error.line}, Col {error.column}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToLine(error.line)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#fca5a5] hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f87171] rounded-sm px-1"
                  >
                    Go to line {error.line}
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-[14px] text-[#f1f5f9] leading-relaxed">{error.message}</p>

                {error.sourceLine.trim().length > 0 && (
                  <pre className="m-0 rounded-lg border border-line bg-canvas px-3.5 py-2.5 font-mono text-[13px] leading-[20px] overflow-x-auto text-[#e2e8f0]">
                    <span className="text-[#64748b] select-none mr-3 tabular-nums">
                      {String(error.line).padStart(2, ' ')} |
                    </span>
                    <span>{error.sourceLine}</span>
                    {'\n'}
                    <span className="text-[#64748b] select-none mr-3">   |</span>
                    <span className="text-[#f87171] font-semibold">
                      {' '.repeat(Math.max(0, error.column - 1))}^
                    </span>
                  </pre>
                )}

                <p className="text-xs text-[#cbd5e1] leading-relaxed">
                  <span className="font-semibold text-[#e2e8f0]">How to fix: </span>
                  {error.hint}
                </p>
              </div>
            )}

            {/* Empty output after a successful run with no say statements */}
            {result?.ok && outputLines.length === 0 && (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-[#cbd5e1]">
                  Program finished with no output
                </p>
                <p className="text-xs text-[#7d8b9d] mt-1">
                  Add a <code className="font-mono text-[#7dd3fc]">say(...)</code>,{' '}
                  <code className="font-mono text-[#7dd3fc]">print(...)</code>, or{' '}
                  <code className="font-mono text-[#7dd3fc]">cout &lt;&lt; ... &lt;&lt; endl</code>{' '}
                  statement to print output here.
                </p>
              </div>
            )}
          </div>
        ) : (
          /* Variables Inspector Tab */
          <div>
            {variables.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-[#cbd5e1]">No variables stored yet</p>
                <p className="text-xs text-[#7d8b9d] mt-1">
                  Declare variables like <code className="font-mono text-[#7dd3fc]">int score = 10</code>{' '}
                  or <code className="font-mono text-[#7dd3fc]">let score = 10</code> to inspect them here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-xs text-[#8492a6]">
                      <th className="py-2 pr-4 font-medium">Name</th>
                      <th className="py-2 pr-4 font-medium">Type</th>
                      <th className="py-2 pr-4 font-medium">Value</th>
                      <th className="py-2 font-medium text-right">Line</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {variables.map((entry) => (
                      <tr
                        key={entry.name}
                        className="border-b border-line/60 hover:bg-[#171f2a]/60 transition-colors"
                      >
                        <td className="py-2.5 pr-4 text-[#e2e8f0] font-medium">{entry.name}</td>
                        <td className="py-2.5 pr-4 text-[#8492a6] font-sans text-xs whitespace-nowrap">
                          {entry.type}
                          {entry.isConst ? ' · const' : ''}
                        </td>
                        <td
                          className={`py-2.5 pr-4 break-all ${
                            entry.type === 'string'
                              ? 'text-[#86efac]'
                              : entry.type === 'number' || entry.type === 'enum'
                                ? 'text-[#fcd34d] tabular-nums'
                                : entry.type === 'array' || entry.type === 'object'
                                  ? 'text-[#cbd5e1]'
                                  : 'text-[#7dd3fc]'
                          }`}
                        >
                          {entry.type === 'string' ? `"${entry.value}"` : formatValue(entry.value)}
                        </td>
                        <td className="py-2.5 text-right text-[#758496] tabular-nums">
                          <button
                            type="button"
                            onClick={() => onJumpToLine(entry.updatedAtLine)}
                            className="hover:text-accent transition-colors cursor-pointer"
                          >
                            {entry.updatedAtLine}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Real execution summary footer (never fake telemetry) */}
      <div className="h-8 px-4 flex items-center justify-between border-t border-line bg-[#0e131a] text-[11.5px] font-mono tabular-nums shrink-0">
        {cleared ? (
          <span className="text-[#758496] font-sans">Ready</span>
        ) : error ? (
          <span className="text-[#f87171] font-sans font-medium">
            Stopped with {error.phase.toLowerCase()} error on line {error.line}
          </span>
        ) : result ? (
          <>
            <span className="text-[#86efac] font-sans font-medium">
              {result.output.length} {result.output.length === 1 ? 'line' : 'lines'} printed
            </span>
            <span className="text-[#758496]">
              {result.variables.length} {result.variables.length === 1 ? 'var' : 'vars'} ·{' '}
              {result.durationMs < 1 ? '<1 ms' : `${result.durationMs.toFixed(1)} ms`}
            </span>
          </>
        ) : (
          <span className="text-[#758496] font-sans">Ready</span>
        )}
      </div>
    </section>
  );
}
