"use client";

import { History, Trash2 } from "lucide-react";
import { formatPct, formatSignedINR } from "@/lib/format";
import type { SavedRunSnapshot } from "@/lib/storage";

interface RunHistoryProps {
  runs: SavedRunSnapshot[];
  onLoadRun: (run: SavedRunSnapshot) => void;
  onClearHistory: () => void;
}

export function RunHistory({
  runs,
  onLoadRun,
  onClearHistory,
}: RunHistoryProps) {
  if (runs.length === 0) return null;

  return (
    <section
      aria-labelledby="run-history-heading"
      className="no-print rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <h2
            id="run-history-heading"
            className="text-sm font-semibold text-white"
          >
            Recent Analyses
          </h2>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-borderSubtle bg-bg px-2.5 py-1 text-[11px] font-medium text-slate-400 transition hover:border-drawdown/50 hover:text-drawdown focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[28px] sm:px-2 sm:text-[10px]"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          Clear
        </button>
      </div>

      <ul className="space-y-1.5">
        {runs.map((run) => {
          const isNeg = run.totalChangeINR < 0;
          const isPos = run.totalChangeINR > 0;
          return (
            <li key={run.id}>
              <button
                type="button"
                onClick={() => onLoadRun(run)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-bg/60 px-2.5 py-2 text-left text-[11px] transition hover:border-ai/50 hover:bg-panelAlt"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-200">
                    {run.scenarioLabel}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {run.source === "gemini" ? "Gemini AI" : "Offline"} · Risk{" "}
                    {run.riskScore} ({run.riskLevel})
                  </p>
                </div>
                <div className="shrink-0 text-right font-mono tabular-nums">
                  <p
                    className={`font-semibold ${
                      isNeg
                        ? "text-drawdown"
                        : isPos
                          ? "text-cushion"
                          : "text-slate-300"
                    }`}
                  >
                    {formatSignedINR(run.totalChangeINR)}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    DD {formatPct(run.drawdownPct, 2, false)}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
