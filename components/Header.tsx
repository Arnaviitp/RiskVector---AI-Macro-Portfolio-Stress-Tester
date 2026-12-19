"use client";

import { Activity, Calculator, Check, Share2 } from "lucide-react";
import type { ViewMode } from "@/lib/storage";
import type { AIStatusState } from "@/lib/types";
import { AIStatusBadge } from "./AIStatusBadge";

interface HeaderProps {
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  aiStatus: AIStatusState;
  matrixModified: boolean;
  shareCopied: boolean;
  onShareLink: () => void;
  onOpenAudit: () => void;
  onOpenMethodology: () => void;
}

export function Header({
  viewMode,
  onChangeViewMode,
  aiStatus,
  matrixModified,
  shareCopied,
  onShareLink,
  onOpenAudit,
  onOpenMethodology,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-borderSubtle bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* 1. Brand mark */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ai/40 bg-panel text-ai">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1
                aria-label="RISKVECTOR — AI Macro Portfolio Stress-Tester"
                className="text-sm font-bold tracking-wider text-white sm:text-base"
              >
                RISKVECTOR
              </h1>
              <p className="text-[11px] leading-tight text-slate-400">
                AI Macro Portfolio Stress-Tester
              </p>
            </div>
          </div>

          {/* 2. Simple / Pro toggle */}
          <div
            role="group"
            aria-label="Display mode"
            className="no-print inline-flex rounded-lg border border-borderSubtle bg-panel p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode("simple")}
              aria-pressed={viewMode === "simple"}
              className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                viewMode === "simple"
                  ? "bg-ai/20 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("pro")}
              aria-pressed={viewMode === "pro"}
              className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                viewMode === "pro"
                  ? "bg-ai/20 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Pro / Audit
            </button>
          </div>

          {/* 3 & 4. Unified AI status + Share (+ Pro-only Audit button) */}
          <div className="flex flex-wrap items-center gap-2">
            <AIStatusBadge status={aiStatus} />

            <button
              type="button"
              onClick={onShareLink}
              aria-label="Copy shareable scenario link"
              className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {shareCopied ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-cushion"
                    aria-hidden="true"
                  />
                  <span className="text-cushion">Copied</span>
                </>
              ) : (
                <>
                  <Share2
                    className="h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <span>Share</span>
                </>
              )}
            </button>

            {viewMode === "pro" && (
              <button
                type="button"
                onClick={onOpenAudit}
                aria-label="Open Audit Math and Sensitivity Matrix"
                className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Calculator
                  className="h-3.5 w-3.5 text-ai"
                  aria-hidden="true"
                />
                <span>Audit Math &amp; Matrix</span>
                {matrixModified && (
                  <span className="rounded bg-warn/20 px-1.5 py-0.5 text-[10px] font-semibold text-warn">
                    Custom
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clean 1-line muted educational note */}
      <div className="border-t border-borderSubtle/70 bg-panel/50">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-1.5 px-4 py-1 text-center text-[11px] text-slate-400 sm:px-6">
          <span>
            Hypothetical scenario simulator — educational only, not investment
            advice
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenMethodology}
            className="no-print font-medium text-ai underline-offset-2 transition hover:text-cyan-200 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            How it works
          </button>
        </div>
      </div>
    </header>
  );
}
