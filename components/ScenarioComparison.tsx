"use client";

import { useMemo } from "react";
import { Layers } from "lucide-react";
import { computeHeuristicRiskScore, scoreToRiskLevel } from "@/lib/fallback";
import { formatINR, formatPct, formatSignedINR } from "@/lib/format";
import { PRESET_SCENARIOS, factorsMatch } from "@/lib/scenarios";
import { runStressTest } from "@/lib/stressEngine";
import type {
  Holding,
  MacroShockFactors,
  PresetScenario,
  RiskLevel,
  SensitivityMatrix,
} from "@/lib/types";

interface ScenarioComparisonProps {
  holdings: Holding[];
  matrix: SensitivityMatrix;
  activeFactors: MacroShockFactors;
  onSelectPreset: (preset: PresetScenario) => void;
}

const RISK_BADGE: Record<RiskLevel, string> = {
  Low: "border-cushion/40 bg-cushion/10 text-cushion",
  Moderate: "border-ai/40 bg-ai/10 text-ai",
  High: "border-warn/40 bg-warn/10 text-warn",
  Severe: "border-drawdown/40 bg-drawdown/10 text-drawdown",
};

export function ScenarioComparison({
  holdings,
  matrix,
  activeFactors,
  onSelectPreset,
}: ScenarioComparisonProps) {
  const rows = useMemo(
    () =>
      PRESET_SCENARIOS.map((preset) => {
        const res = runStressTest(holdings, preset.factors, preset.label, matrix);
        const riskScore = computeHeuristicRiskScore(res);
        const drawdownPct = Math.max(0, -res.netImpactPct);
        return {
          preset,
          result: res,
          drawdownPct,
          riskScore,
          riskLevel: scoreToRiskLevel(riskScore),
          isActive: factorsMatch(activeFactors, preset.factors),
        };
      }),
    [holdings, matrix, activeFactors]
  );

  if (holdings.length === 0) return null;

  return (
    <section
      aria-labelledby="scenario-comparison-heading"
      className="rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Layers className="h-4 w-4 text-ai" aria-hidden="true" />
          <div>
            <h2
              id="scenario-comparison-heading"
              className="text-sm font-semibold text-white"
            >
              Multi-Scenario Comparison Matrix
            </h2>
            <p className="text-xs text-slate-400">
              All 5 presets evaluated against your current portfolio. Drawdown =
              max(0, −Net %). Click any row to load.
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-borderSubtle">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead>
            <tr className="border-b border-borderSubtle bg-bg/90 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <th className="px-2 py-2">Scenario</th>
              <th className="px-1.5 py-2 text-right">Impact</th>
              <th className="px-1.5 py-2 text-right">Net %</th>
              <th className="hidden px-1.5 py-2 text-right xl:table-cell">DD %</th>
              <th className="hidden px-1.5 py-2 text-right xl:table-cell">Cushion</th>
              <th className="px-1.5 py-2">Worst</th>
              <th className="px-1.5 py-2">Best / Least Hit</th>
              <th className="px-2 py-2 text-right">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderSubtle/70">
            {rows.map(
              ({
                preset,
                result,
                drawdownPct,
                riskScore,
                riskLevel,
                isActive,
              }) => {
                const isNeg = result.totalChangeINR < 0;
                const isPos = result.totalChangeINR > 0;
                return (
                  <tr
                    key={preset.id}
                    onClick={() => onSelectPreset(preset)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectPreset(preset);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isActive}
                    aria-label={`Load scenario ${preset.name}${isActive ? " (active)" : ""}`}
                    className={`cursor-pointer transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 ${
                      isActive
                        ? "border-l-2 border-l-ai bg-ai/10 text-white"
                        : "bg-panel text-slate-200 hover:bg-panelAlt/70"
                    }`}
                  >
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isActive ? "bg-ai" : "bg-slate-600"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-medium leading-tight">
                          {preset.name}
                        </span>
                        {isActive && (
                          <span className="hidden rounded bg-ai/20 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ai 2xl:inline">
                            Active
                          </span>
                        )}
                      </div>
                    </td>
                    <td
                      className={`whitespace-nowrap px-1.5 py-2 text-right font-mono font-semibold tabular-nums ${
                        isNeg
                          ? "text-drawdown"
                          : isPos
                            ? "text-cushion"
                            : "text-slate-300"
                      }`}
                    >
                      {formatSignedINR(result.totalChangeINR)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-1.5 py-2 text-right font-mono tabular-nums ${
                        isNeg
                          ? "text-rose-300"
                          : isPos
                            ? "text-emerald-300"
                            : "text-slate-300"
                      }`}
                    >
                      {formatPct(result.netImpactPct, 2, true)}
                    </td>
                    <td className="hidden whitespace-nowrap px-1.5 py-2 text-right font-mono text-slate-300 tabular-nums xl:table-cell">
                      {formatPct(drawdownPct, 2, false)}
                    </td>
                    <td className="hidden whitespace-nowrap px-1.5 py-2 text-right font-mono text-emerald-300/90 tabular-nums xl:table-cell">
                      {result.cushionINR > 0
                        ? `+${formatINR(result.cushionINR)}`
                        : "₹0"}
                    </td>
                    <td className="px-1.5 py-2 text-slate-300">
                      {result.worstHolding ? (
                        <div className="leading-tight">
                          <span className="block max-w-[96px] truncate">
                            {result.worstHolding.name}
                          </span>
                          <span className="font-mono text-[10px] text-rose-300 tabular-nums">
                            {formatSignedINR(result.worstHolding.changeINR)}
                          </span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-1.5 py-2 text-slate-300">
                      {result.bestHolding ? (
                        <div className="leading-tight">
                          <span className="block max-w-[96px] truncate">
                            {result.bestHolding.name}
                          </span>
                          <span
                            className={`font-mono text-[10px] tabular-nums ${
                              result.bestHolding.changeINR > 0
                                ? "text-emerald-300"
                                : "text-slate-400"
                            }`}
                          >
                            {formatSignedINR(result.bestHolding.changeINR)}
                          </span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-right">
                      <span
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${RISK_BADGE[riskLevel]}`}
                      >
                        {riskScore} · {riskLevel}
                      </span>
                    </td>
                  </tr>
                );
              }
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
