"use client";

import { Activity, AlertTriangle, Calculator, Check, Share2 } from "lucide-react";
import { DISCLAIMER_TEXT } from "@/lib/scenarios";
import type { AIStatusState } from "@/lib/types";
import { AIStatusBadge } from "./AIStatusBadge";

interface HeaderProps {
  aiStatus: AIStatusState;
  matrixModified: boolean;
  shareCopied: boolean;
  onShareLink: () => void;
  onOpenAudit: () => void;
}

export function Header({
  aiStatus,
  matrixModified,
  shareCopied,
  onShareLink,
  onOpenAudit,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-borderSubtle bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ai/40 bg-panel text-ai">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  aria-label="RiskVector — Educational"
                  className="text-base font-semibold tracking-tight text-white sm:text-lg"
                >
                  RiskVector
                </h1>
                <span className="rounded border border-borderSubtle bg-panel px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Educational
                </span>
              </div>
              <p className="text-xs text-slate-400">
                AI Macro Portfolio Stress-Tester
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <AIStatusBadge status={aiStatus} />

            <button
              type="button"
              onClick={onShareLink}
              aria-label="Copy shareable scenario link"
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {shareCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-cushion" aria-hidden="true" />
                  <span className="text-cushion">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span className="hidden sm:inline">Share Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              aria-label="Open Audit Math and Sensitivity Matrix"
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Calculator className="h-3.5 w-3.5 text-ai" aria-hidden="true" />
              <span>Audit Math &amp; Matrix</span>
              {matrixModified && (
                <span
                  className="ml-0.5 rounded bg-warn/20 px-1.5 py-0.5 text-[10px] font-semibold text-warn"
                  title="Custom sensitivity coefficients active"
                >
                  Custom
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Educational Disclaimer Strip */}
      <div className="border-t border-warn/25 bg-warn/10">
        <div className="mx-auto flex max-w-[1440px] items-center justify-center gap-2 px-4 py-1.5 text-center text-[11px] font-medium text-amber-200 sm:px-6 sm:text-xs">
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 text-warn"
            aria-hidden="true"
          />
          <span>{DISCLAIMER_TEXT}</span>
        </div>
      </div>
    </header>
  );
}
