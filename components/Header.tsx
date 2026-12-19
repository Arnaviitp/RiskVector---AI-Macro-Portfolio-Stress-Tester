"use client";

import {
  Activity,
  AlertTriangle,
  Calculator,
  Cpu,
  ShieldCheck,
} from "lucide-react";
import { DISCLAIMER_TEXT } from "@/lib/scenarios";
import type { InsightSource } from "@/lib/types";

interface HeaderProps {
  aiMode: InsightSource;
  aiModel: string | null;
  matrixModified: boolean;
  onOpenAudit: () => void;
}

export function Header({
  aiMode,
  aiModel,
  matrixModified,
  onOpenAudit,
}: HeaderProps) {
  const isLive = aiMode === "gemini";

  return (
    <header className="sticky top-0 z-30 border-b border-borderSubtle bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ai/40 bg-panel text-ai">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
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

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isLive
                  ? "border-ai/40 bg-ai/10 text-ai"
                  : "border-warn/40 bg-warn/10 text-warn"
              }`}
              title={
                isLive && aiModel
                  ? `Server-side Gemini enabled (${aiModel})`
                  : "Running deterministic rule-based diagnostics offline"
              }
            >
              {isLive ? (
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isLive ? "Live Gemini AI" : "Rule-Based Offline Mode"}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenAudit}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-ai/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ai"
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

      {/* Mandatory Educational Disclaimer Strip */}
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
