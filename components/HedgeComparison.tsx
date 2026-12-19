"use client";

import { ArrowRight, Check, Info, X } from "lucide-react";
import { formatINR, formatPct, formatSignedINR } from "@/lib/format";
import type { HedgeSimulationSuccess } from "@/lib/types";

interface HedgeComparisonProps {
  simulation: HedgeSimulationSuccess;
  onKeepChanges: () => void;
  onDiscard: () => void;
}

export function HedgeComparison({
  simulation,
  onKeepChanges,
  onDiscard,
}: HedgeComparisonProps) {
  const {
    hedge,
    transferAmountINR,
    createdSynthetic,
    originalResult,
    hedgedResult,
    netImpactDeltaINR,
    improved,
  } = simulation;

  const unchanged = netImpactDeltaINR === 0;
  const deltaAbs = Math.abs(netImpactDeltaINR);

  const summarySentence = improved
    ? `Net stress impact improves from ${formatSignedINR(originalResult.totalChangeINR)} to ${formatSignedINR(hedgedResult.totalChangeINR)}, an improvement of ${formatINR(deltaAbs)}.`
    : unchanged
      ? `Net stress impact stays unchanged at ${formatSignedINR(hedgedResult.totalChangeINR)}.`
      : `Net stress impact worsens from ${formatSignedINR(originalResult.totalChangeINR)} to ${formatSignedINR(hedgedResult.totalChangeINR)}, a deterioration of ${formatINR(deltaAbs)}.`;

  return (
    <section
      aria-labelledby="hedge-comparison-heading"
      className={`rounded-xl border-2 p-4 ${
        improved
          ? "border-cushion/50 bg-cushion/5"
          : unchanged
            ? "border-slate-600 bg-panel"
            : "border-drawdown/50 bg-drawdown/5"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="mb-1 inline-flex items-center gap-1 rounded bg-panel px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ai">
            Preview Simulation — Not Yet Applied
          </span>
          <h3
            id="hedge-comparison-heading"
            className="text-sm font-semibold text-white"
          >
            Before vs. After Hedge: {hedge.title}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
            <span>
              Moves{" "}
              <strong className="font-mono text-white tabular-nums">
                {formatINR(transferAmountINR)}
              </strong>{" "}
              ({hedge.suggestedShiftPct}% of {hedge.fromSector})
            </span>
            <ArrowRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
            <span>{hedge.toSector}</span>
            <span className="text-slate-500">
              (total capital unchanged at{" "}
              <span className="font-mono tabular-nums text-slate-300">
                {formatINR(hedgedResult.totalPortfolioINR)}
              </span>
              )
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onDiscard}
          aria-label="Discard hedge simulation"
          className="rounded-md p-1 text-slate-400 transition hover:bg-panel hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p
        className={`mb-3 rounded-lg border px-3 py-2 text-xs font-medium ${
          improved
            ? "border-cushion/30 bg-bg/70 text-emerald-200"
            : unchanged
              ? "border-borderSubtle bg-bg/70 text-slate-300"
              : "border-drawdown/30 bg-bg/70 text-rose-200"
        }`}
      >
        {summarySentence}
      </p>

      <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-lg border border-borderSubtle bg-panel p-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Original Net Impact
          </p>
          <p
            className={`mt-1 font-mono text-base font-semibold tabular-nums ${
              originalResult.totalChangeINR < 0
                ? "text-drawdown"
                : originalResult.totalChangeINR > 0
                  ? "text-cushion"
                  : "text-slate-200"
            }`}
          >
            {formatSignedINR(originalResult.totalChangeINR)}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums">
            Drawdown: {formatPct(originalResult.drawdownPct, 2)}
          </p>
        </div>

        <div className="rounded-lg border border-borderSubtle bg-panel p-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Hedged Net Impact
          </p>
          <p
            className={`mt-1 font-mono text-base font-semibold tabular-nums ${
              hedgedResult.totalChangeINR < 0
                ? "text-drawdown"
                : hedgedResult.totalChangeINR > 0
                  ? "text-cushion"
                  : "text-slate-200"
            }`}
          >
            {formatSignedINR(hedgedResult.totalChangeINR)}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums">
            Drawdown: {formatPct(hedgedResult.drawdownPct, 2)}
          </p>
        </div>

        <div className="rounded-lg border border-borderSubtle bg-panel p-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Net Impact Change
          </p>
          <p
            className={`mt-1 font-mono text-base font-semibold tabular-nums ${
              improved
                ? "text-cushion"
                : unchanged
                  ? "text-slate-200"
                  : "text-drawdown"
            }`}
          >
            {formatSignedINR(netImpactDeltaINR)}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums">
            {improved
              ? "Reduced downside / higher gain"
              : unchanged
                ? "Neutral under current factors"
                : "Increased downside under factors"}
          </p>
        </div>
      </div>

      {createdSynthetic && (
        <p className="mb-3 flex items-center gap-1.5 text-[11px] text-cyan-200/90">
          <Info className="h-3.5 w-3.5 shrink-0 text-ai" aria-hidden="true" />
          Creates a synthetic holding labelled{" "}
          <span className="font-semibold">
            Simulated {hedge.toSector} Allocation
          </span>{" "}
          because no {hedge.toSector} holding currently exists.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Discard Simulation
        </button>
        <button
          type="button"
          onClick={onKeepChanges}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cushion/60 bg-cushion/15 px-3.5 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-cushion/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-cushion"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Keep Changes
        </button>
      </div>
    </section>
  );
}
