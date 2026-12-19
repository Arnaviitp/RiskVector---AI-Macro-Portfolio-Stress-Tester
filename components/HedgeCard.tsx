"use client";

import { AlertTriangle, FlaskConical } from "lucide-react";
import { formatINR, formatPct } from "@/lib/format";
import type { HedgeIdea } from "@/lib/types";

interface HedgeCardProps {
  hedge: HedgeIdea;
  fromSectorINR: number;
  toSectorWeightPct: number;
  totalPortfolioINR: number;
  sourceAvailable: boolean;
  isActiveSimulation: boolean;
  buttonLabel?: string;
  onSimulate: (hedge: HedgeIdea) => void;
}

export function HedgeCard({
  hedge,
  fromSectorINR,
  toSectorWeightPct,
  totalPortfolioINR,
  sourceAvailable,
  isActiveSimulation,
  buttonLabel = "Preview This Fix",
  onSimulate,
}: HedgeCardProps) {
  const shiftINR = Math.round(fromSectorINR * (hedge.suggestedShiftPct / 100));
  const totalShiftPct =
    totalPortfolioINR > 0 ? (shiftINR / totalPortfolioINR) * 100 : 0;
  const destHighConcentration = toSectorWeightPct > 25;

  return (
    <article
      className={`flex flex-col rounded-lg border p-3.5 transition ${
        isActiveSimulation
          ? "border-ai bg-ai/5"
          : "border-borderSubtle bg-bg/70"
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <h4 className="text-xs font-semibold text-white">{hedge.title}</h4>
        <span className="shrink-0 whitespace-nowrap rounded bg-panelAlt px-2 py-0.5 font-mono text-[10px] font-semibold text-ai tabular-nums">
          {hedge.suggestedShiftPct}% of sector
        </span>
      </div>

      {/* Single clean action line without duplicated sizing badge */}
      <p
        aria-label={`Move ${formatINR(shiftINR)} from ${hedge.fromSector} to ${hedge.toSector} (${formatPct(totalShiftPct, 2, false)} of total portfolio)`}
        className="mb-2 rounded-md border border-borderSubtle bg-panel px-2.5 py-1.5 text-[11px] font-medium text-slate-100 tabular-nums"
      >
        Move {formatINR(shiftINR)} from{" "}
        <span className="text-slate-200">{hedge.fromSector}</span>{" "}
        <span aria-hidden="true" className="text-slate-500">
          →
        </span>{" "}
        <span className="text-cyan-200">{hedge.toSector}</span>{" "}
        <span className="text-slate-400">
          ({formatPct(totalShiftPct, 2, false)} of total portfolio)
        </span>
      </p>

      {destHighConcentration && (
        <p className="mb-2 flex items-start gap-1 rounded border border-warn/30 bg-warn/10 px-2 py-1 text-[10px] text-amber-200">
          <AlertTriangle
            className="mt-0.5 h-3 w-3 shrink-0 text-warn"
            aria-hidden="true"
          />
          <span>
            {hedge.toSector} is already{" "}
            {formatPct(toSectorWeightPct, 2, false)} (&gt;25%) of the portfolio.
          </span>
        </p>
      )}

      <p className="mb-1.5 text-[11px] leading-relaxed text-slate-300">
        <span className="font-medium text-slate-200">Why:</span>{" "}
        {hedge.rationale}
      </p>
      <p className="mb-2 text-[11px] leading-relaxed text-amber-200/85">
        <span className="font-medium text-warn">Trade-off:</span>{" "}
        {hedge.tradeoff}
      </p>

      <p className="mb-2.5 text-[10px] italic text-slate-500">
        Independent option — simulate individually
      </p>

      <div className="no-print mt-auto">
        <button
          type="button"
          disabled={!sourceAvailable}
          onClick={() => onSimulate(hedge)}
          aria-label={`${buttonLabel}: ${hedge.title} (${hedge.fromSector} to ${hedge.toSector})`}
          className={`inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 ${
            isActiveSimulation
              ? "border-ai bg-ai/20 text-white"
              : "border-ai/45 bg-ai/10 text-ai hover:bg-ai/20"
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isActiveSimulation ? "Previewing Above" : buttonLabel}</span>
        </button>
        {!sourceAvailable && (
          <p className="mt-1 text-center text-[10px] text-warn">
            Disabled: no current holdings in {hedge.fromSector}.
          </p>
        )}
      </div>
    </article>
  );
}
