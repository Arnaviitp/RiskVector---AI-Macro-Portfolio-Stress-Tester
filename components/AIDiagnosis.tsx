"use client";

import { AlertTriangle, Info, RefreshCw } from "lucide-react";
import { formatHHMM } from "@/lib/format";
import type {
  AIInsight,
  AIStatusState,
  HedgeIdea,
  Sector,
  SectorImpact,
} from "@/lib/types";
import { AIStatusBadge } from "./AIStatusBadge";
import { HedgeCard } from "./HedgeCard";

interface AIDiagnosisProps {
  insight: AIInsight;
  aiStatus: AIStatusState;
  model: string | null;
  analyzedAt: string | null;
  fallbackReason: string | null;
  isStale: boolean;
  isAnalyzing: boolean;
  totalPortfolioINR: number;
  sectorImpacts: SectorImpact[];
  activeSectors: ReadonlySet<Sector>;
  activeHedgeKey: string | null;
  hedgeButtonLabel?: string;
  onSimulateHedge: (hedge: HedgeIdea, key: string) => void;
  onReanalyze: () => void;
}

export function AIDiagnosis({
  insight,
  aiStatus,
  model,
  analyzedAt,
  fallbackReason,
  isStale,
  isAnalyzing,
  totalPortfolioINR,
  sectorImpacts,
  activeSectors,
  activeHedgeKey,
  hedgeButtonLabel = "Preview This Fix",
  onSimulateHedge,
  onReanalyze,
}: AIDiagnosisProps) {
  const sectorMap = new Map<Sector, SectorImpact>(
    sectorImpacts.map((s) => [s.sector, s])
  );
  const timeLabel = formatHHMM(analyzedAt);

  // Detect if multiple hedge cards trim the same source sector
  const fromCounts = new Map<Sector, number>();
  for (const h of insight.hedges) {
    fromCounts.set(h.fromSector, (fromCounts.get(h.fromSector) ?? 0) + 1);
  }
  const overlappingSources = Array.from(fromCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([sector]) => sector);

  return (
    <section
      aria-labelledby="ai-diagnosis-heading"
      className="rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="ai-diagnosis-heading"
            className="text-sm font-semibold text-white"
          >
            AI Risk Diagnosis &amp; Hedge Ideas
          </h2>
          <AIStatusBadge status={aiStatus} />
          {timeLabel && (
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              Analyzed {timeLabel}
            </span>
          )}
          {aiStatus === "ai_live_fresh" && model && (
            <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              {model}
            </span>
          )}
        </div>

        {isStale && (
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onReanalyze}
            className="no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-warn/60 bg-warn/15 px-3 py-1.5 text-[11px] font-semibold text-warn transition hover:bg-warn/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-50 sm:min-h-[30px] sm:px-2.5 sm:py-1"
          >
            <RefreshCw
              className={`h-3 w-3 ${isAnalyzing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh Analysis
          </button>
        )}
      </div>

      {/* Privacy micro-note */}
      <p className="mb-3 flex items-center gap-1.5 text-[10px] text-slate-400">
        <Info className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
        <span>
          Only sector weights &amp; shock factors are sent to Gemini; raw names
          stay local unless you click Run AI Check.
        </span>
      </p>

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
            changed since this diagnostic ran. KPI cards, charts, and audit
            table reflect your latest inputs live; click{" "}
            <span className="font-semibold">Run AI Check</span> to refresh.
          </div>
        </div>
      )}

      {fallbackReason &&
        aiStatus !== "ai_live_fresh" &&
        aiStatus !== "ai_loading" && (
          <p className="mb-3 rounded-md border border-borderSubtle bg-bg/60 px-2.5 py-1.5 text-[11px] text-slate-400">
            Note: {fallbackReason}
          </p>
        )}

      <div
        className={`space-y-3 transition-opacity ${
          isStale ? "opacity-80" : "opacity-100"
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
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Educational Diversification &amp; Hedge Concepts
            </h3>
            {overlappingSources.length > 0 && (
              <span className="text-[10px] text-amber-300/90">
                Multiple options trim {overlappingSources.join(", ")} — evaluate
                each individually
              </span>
            )}
          </div>
          {insight.hedges.length === 0 ? (
            <p className="rounded-lg border border-dashed border-borderSubtle px-3 py-4 text-center text-xs text-slate-500">
              Add holdings and run analysis to generate hedge concepts.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {insight.hedges.map((hedge, idx) => {
                const key = `${hedge.fromSector}->${hedge.toSector}:${hedge.suggestedShiftPct}:${idx}`;
                const fromInfo = sectorMap.get(hedge.fromSector);
                const toInfo = sectorMap.get(hedge.toSector);
                return (
                  <HedgeCard
                    key={key}
                    hedge={hedge}
                    fromSectorINR={fromInfo?.beforeINR ?? 0}
                    toSectorWeightPct={toInfo?.weightPct ?? 0}
                    totalPortfolioINR={totalPortfolioINR}
                    sourceAvailable={activeSectors.has(hedge.fromSector)}
                    isActiveSimulation={activeHedgeKey === key}
                    buttonLabel={hedgeButtonLabel}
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
