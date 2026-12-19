"use client";

import { AlertTriangle, Cpu, RefreshCw, ShieldCheck } from "lucide-react";
import type {
  AIInsight,
  HedgeIdea,
  InsightSource,
  Sector,
} from "@/lib/types";
import { HedgeCard } from "./HedgeCard";

interface AIDiagnosisProps {
  insight: AIInsight;
  source: InsightSource;
  model: string | null;
  fallbackReason: string | null;
  isStale: boolean;
  isAnalyzing: boolean;
  activeSectors: ReadonlySet<Sector>;
  activeHedgeKey: string | null;
  onSimulateHedge: (hedge: HedgeIdea, key: string) => void;
  onReanalyze: () => void;
}

export function AIDiagnosis({
  insight,
  source,
  model,
  fallbackReason,
  isStale,
  isAnalyzing,
  activeSectors,
  activeHedgeKey,
  onSimulateHedge,
  onReanalyze,
}: AIDiagnosisProps) {
  const isGemini = source === "gemini";

  return (
    <section
      aria-labelledby="ai-diagnosis-heading"
      className="rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2
            id="ai-diagnosis-heading"
            className="text-sm font-semibold text-white"
          >
            AI Risk Diagnosis &amp; Hedge Ideas
          </h2>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              isGemini
                ? "border-ai/40 bg-ai/10 text-ai"
                : "border-warn/40 bg-warn/10 text-warn"
            }`}
          >
            {isGemini ? (
              <Cpu className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            )}
            {isGemini
              ? `Gemini AI${model ? ` (${model})` : ""}`
              : "Rule-Based Fallback"}
          </span>
        </div>

        {isStale && (
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onReanalyze}
            className="inline-flex items-center gap-1.5 rounded-md border border-warn/60 bg-warn/15 px-2.5 py-1 text-[11px] font-semibold text-warn transition hover:bg-warn/25 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${isAnalyzing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh Analysis
          </button>
        )}
      </div>

      {isStale && (
        <div
          role="status"
          className="mb-3 flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-amber-200"
        >
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn"
            aria-hidden="true"
          />
          <div>
            <strong className="font-semibold text-warn">
              Analysis Outdated:
            </strong>{" "}
            Portfolio holdings, macro factors, or sensitivity coefficients have
            changed since this diagnostic ran. The KPI cards, charts, and audit
            table reflect your latest inputs live; click{" "}
            <span className="font-semibold">Analyze with AI</span> for an
            updated commentary.
          </div>
        </div>
      )}

      {fallbackReason && !isGemini && (
        <p className="mb-3 rounded-md border border-borderSubtle bg-bg/60 px-2.5 py-1.5 text-[11px] text-slate-400">
          Fallback note: {fallbackReason}
        </p>
      )}

      <div
        className={`space-y-3 transition-opacity ${
          isStale ? "opacity-75" : "opacity-100"
        }`}
      >
        <div className="rounded-lg border border-borderSubtle bg-bg/70 p-3">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-ai">
            Executive Summary
          </p>
          <p className="text-xs leading-relaxed text-slate-200">
            {insight.executiveSummary}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-warn/25 bg-warn/5 p-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-warn">
              Concentration Alert
            </p>
            <p className="text-xs leading-relaxed text-slate-200">
              {insight.concentrationAlert}
            </p>
          </div>

          <div className="rounded-lg border border-drawdown/25 bg-drawdown/5 p-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-drawdown">
              Worst Driver Explanation
            </p>
            <p className="text-xs leading-relaxed text-slate-200">
              {insight.worstDriverExplanation}
            </p>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Educational Diversification &amp; Hedge Concepts
          </h3>
          {insight.hedges.length === 0 ? (
            <p className="rounded-lg border border-dashed border-borderSubtle px-3 py-4 text-center text-xs text-slate-500">
              Add holdings and run analysis to generate hedge concepts.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {insight.hedges.map((hedge, idx) => {
                const key = `${hedge.fromSector}->${hedge.toSector}:${hedge.suggestedShiftPct}:${idx}`;
                return (
                  <HedgeCard
                    key={key}
                    hedge={hedge}
                    sourceAvailable={activeSectors.has(hedge.fromSector)}
                    isActiveSimulation={activeHedgeKey === key}
                    onSimulate={(h) => onSimulateHedge(h, key)}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
