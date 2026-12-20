"use client";

import { forwardRef } from "react";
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

export const Header = forwardRef<HTMLElement, HeaderProps>(function Header(
  {
    viewMode,
    onChangeViewMode,
    aiStatus,
    matrixModified,
    shareCopied,
    onShareLink,
    onOpenAudit,
    onOpenMethodology,
  },
  ref
) {
  return (
    <header
      ref={ref}
      className="sticky top-0 z-30 border-b border-borderSubtle bg-bg/95 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-[1440px] px-3 py-2 sm:px-6 sm:py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 1. Brand mark */}
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ai/40 bg-panel text-ai sm:h-9 sm:w-9">
              <Activity className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </div>
            <div>
              <h1
                aria-label="RISKVECTOR — AI Macro Portfolio Stress-Tester"
                className="text-sm font-bold leading-tight tracking-wider text-white sm:text-base"
              >
                RISKVECTOR
              </h1>
              <p className="hidden text-[11px] leading-tight text-slate-400 sm:block">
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
              className={`min-h-[40px] rounded-md px-2.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px] sm:px-3 ${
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
              className={`min-h-[40px] rounded-md px-2.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[34px] sm:px-3 ${
                viewMode === "pro"
                  ? "bg-ai/20 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Pro / Audit
            </button>
          </div>

          {/* 3 & 4. Unified AI status + Share (+ Pro-only Audit button) */}
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <AIStatusBadge status={aiStatus} />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onShareLink}
                aria-label="Copy shareable scenario link"
                className="no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[36px]"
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
                  className="no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-[36px] sm:px-3"
                >
                  <Calculator
                    className="h-3.5 w-3.5 text-ai"
                    aria-hidden="true"
                  />
                  <span className="hidden md:inline">Audit Math &amp; Matrix</span>
                  <span className="md:hidden">Matrix</span>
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
      </div>

      {/* Clean 1-line muted educational note */}
      <div className="border-t border-borderSubtle/70 bg-panel/50">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 px-3 py-1 text-center text-[11px] text-slate-400 sm:px-6">
          <span>
            Hypothetical scenario simulator — educational only, not investment
            advice
          </span>
          <span aria-hidden="true" className="hidden text-slate-600 sm:inline">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenMethodology}
            className="no-print inline-flex min-h-[28px] items-center font-medium text-ai underline-offset-2 transition hover:text-cyan-200 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:min-h-0"
          >
            How it works
          </button>
        </div>
      </div>
    </header>
  );
});
