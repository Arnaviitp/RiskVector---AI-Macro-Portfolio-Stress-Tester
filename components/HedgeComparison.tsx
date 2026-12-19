"use client";

import { Check, Info, X } from "lucide-react";
import { computeHeuristicRiskScore, scoreToRiskLevel } from "@/lib/fallback";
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
  const origRisk = computeHeuristicRiskScore(originalResult);
  const hedgedRisk = computeHeuristicRiskScore(hedgedResult);
  const origLevel = scoreToRiskLevel(origRisk);
  const hedgedLevel = scoreToRiskLevel(hedgedRisk);
  const totalShiftPct =
    originalResult.totalPortfolioINR > 0
      ? (transferAmountINR / originalResult.totalPortfolioINR) * 100
      : 0;

  const summarySentence = improved
    ? `Net stress impact improves from ${formatSignedINR(originalResult.totalChangeINR)} to ${formatSignedINR(hedgedResult.totalChangeINR)}, saving ${formatINR(deltaAbs)}.`
    : unchanged
      ? `Net stress impact stays unchanged at ${formatSignedINR(hedgedResult.totalChangeINR)}.`
      : `Net stress impact worsens from ${formatSignedINR(originalResult.totalChangeINR)} to ${formatSignedINR(hedgedResult.totalChangeINR)}, adding ${formatINR(deltaAbs)} in downside.`;

  return (
    <section
      aria-labelledby="hedge-comparison-heading"
      className={`scroll-mt-40 rounded-xl border-2 p-4 ${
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
            <span className="font-mono tabular-nums">
              {hedge.suggestedShiftPct}% of {hedge.fromSector} ·{" "}
              {formatPct(totalShiftPct, 2, false)} of total ·{" "}
              <strong className="text-white">
                {formatINR(transferAmountINR)}
              </strong>
            </span>
            <span
              aria-label={`from ${hedge.fromSector} to ${hedge.toSector}`}
              className="rounded border border-borderSubtle bg-panel px-1.5 py-0.5 text-[11px]"
            >
              {hedge.fromSector} → {hedge.toSector}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onDiscard}
          aria-label="Discard hedge simulation"
          className="no-print rounded-md p-1 text-slate-400 transition hover:bg-panel hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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

      {/* Side-by-side comparison table */}
      <div className="mb-3 overflow-x-auto rounded-lg border border-borderSubtle bg-panel">
        <table className="w-full min-w-[460px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-borderSubtle bg-bg/80 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <th className="px-3 py-2 text-left">Metric</th>
              <th className="px-3 py-2 text-right">Before</th>
              <th className="px-3 py-2 text-right">After</th>
              <th className="px-3 py-2 text-right">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderSubtle/60 font-mono tabular-nums">
            <tr>
              <td className="px-3 py-2 font-sans text-slate-300">
                Net ₹ Impact
              </td>
              <td className="px-3 py-2 text-right text-slate-200">
                {formatSignedINR(originalResult.totalChangeINR)}
              </td>
              <td
                className={`px-3 py-2 text-right font-semibold ${
                  hedgedResult.totalChangeINR < 0
                    ? "text-drawdown"
                    : hedgedResult.totalChangeINR > 0
                      ? "text-cushion"
                      : "text-slate-200"
                }`}
              >
                {formatSignedINR(hedgedResult.totalChangeINR)}
              </td>
              <td
                className={`px-3 py-2 text-right font-semibold ${
                  improved
                    ? "text-cushion"
                    : unchanged
                      ? "text-slate-400"
                      : "text-drawdown"
                }`}
              >
                {improved
                  ? `${formatINR(deltaAbs)} saved`
                  : unchanged
                    ? "₹0"
                    : `-${formatINR(deltaAbs)}`}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-sans text-slate-300">
                Drawdown %
              </td>
              <td className="px-3 py-2 text-right text-slate-200">
                {formatPct(originalResult.drawdownPct, 2, false)}
              </td>
              <td className="px-3 py-2 text-right text-slate-100">
                {formatPct(hedgedResult.drawdownPct, 2, false)}
              </td>
              <td
                className={`px-3 py-2 text-right ${
                  hedgedResult.drawdownPct < originalResult.drawdownPct
                    ? "text-cushion"
                    : hedgedResult.drawdownPct > originalResult.drawdownPct
                      ? "text-drawdown"
                      : "text-slate-400"
                }`}
              >
                {formatPct(
                  hedgedResult.drawdownPct - originalResult.drawdownPct,
                  2,
                  true
                )}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-sans text-slate-300">
                Risk Score (Heuristic)
              </td>
              <td className="px-3 py-2 text-right text-slate-200">
                {origRisk} ({origLevel})
              </td>
              <td className="px-3 py-2 text-right text-slate-100">
                {hedgedRisk} ({hedgedLevel})
              </td>
              <td
                className={`px-3 py-2 text-right ${
                  hedgedRisk < origRisk
                    ? "text-cushion"
                    : hedgedRisk > origRisk
                      ? "text-drawdown"
                      : "text-slate-400"
                }`}
              >
                {hedgedRisk - origRisk > 0
                  ? `+${hedgedRisk - origRisk}`
                  : hedgedRisk - origRisk}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-sans text-slate-300">
                Top-2 Concentration %
              </td>
              <td className="px-3 py-2 text-right text-slate-200">
                {formatPct(originalResult.topTwoWeightPct, 2, false)}
              </td>
              <td className="px-3 py-2 text-right text-slate-100">
                {formatPct(hedgedResult.topTwoWeightPct, 2, false)}
              </td>
              <td
                className={`px-3 py-2 text-right ${
                  hedgedResult.topTwoWeightPct < originalResult.topTwoWeightPct
                    ? "text-cushion"
                    : hedgedResult.topTwoWeightPct >
                        originalResult.topTwoWeightPct
                      ? "text-warn"
                      : "text-slate-400"
                }`}
              >
                {formatPct(
                  hedgedResult.topTwoWeightPct - originalResult.topTwoWeightPct,
                  2,
                  true
                )}
              </td>
            </tr>
          </tbody>
        </table>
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

      <div className="no-print flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-panel px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Discard
        </button>
        <button
          type="button"
          onClick={onKeepChanges}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cushion/60 bg-cushion/15 px-3.5 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-cushion/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Keep Changes
        </button>
      </div>
    </section>
  );
}
