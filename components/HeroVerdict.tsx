"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatINR, formatPct, formatSignedINR } from "@/lib/format";
import type { RiskLevel, StressResult } from "@/lib/types";
import { HelpTooltip } from "./HelpTooltip";

interface HeroVerdictProps {
  result: StressResult;
  riskScore: number;
  riskLevel: RiskLevel;
}

const RISK_STYLES: Record<RiskLevel, string> = {
  Low: "border-cushion/40 bg-cushion/10 text-cushion",
  Moderate: "border-ai/40 bg-ai/10 text-ai",
  High: "border-warn/40 bg-warn/10 text-warn",
  Severe: "border-drawdown/40 bg-drawdown/10 text-drawdown",
};

export function HeroVerdict({
  result,
  riskScore,
  riskLevel,
}: HeroVerdictProps) {
  const isNeg = result.totalChangeINR < 0;
  const isPos = result.totalChangeINR > 0;
  const worst = result.worstHolding;
  const best = result.bestHolding;

  let takeaway =
    "Add at least one holding in Step 1 to see your instant Rupee stress-test verdict.";
  if (result.totalPortfolioINR > 0 && worst) {
    if (result.totalChangeINR === 0) {
      takeaway =
        "Under zero shock, every holding stays flat at its starting Rupee value.";
    } else if (best && best.id !== worst.id && best.changeINR > 0) {
      takeaway = `${worst.name} hurts your portfolio most (${formatSignedINR(worst.changeINR)}), while ${best.name} cushions the drop (${formatSignedINR(best.changeINR)}).`;
    } else if (best && best.id !== worst.id && best.changeINR <= 0) {
      takeaway = `${worst.name} hurts your portfolio most (${formatSignedINR(worst.changeINR)}). ${best.name} is least hit at ${formatSignedINR(best.changeINR)}.`;
    } else {
      takeaway = `${worst.name} accounts for your portfolio move (${formatSignedINR(worst.changeINR)}) under this scenario.`;
    }
  }

  return (
    <section
      aria-labelledby="step-3-verdict-heading"
      className={`rounded-2xl border p-5 transition ${
        isNeg
          ? "border-drawdown/35 bg-gradient-to-br from-panel to-rose-950/20"
          : isPos
            ? "border-cushion/35 bg-gradient-to-br from-panel to-emerald-950/20"
            : "border-borderSubtle bg-panel"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ai">
            3. Your Result
          </p>
          <h2
            id="step-3-verdict-heading"
            className="text-sm font-medium text-slate-300"
          >
            {result.scenarioLabel}
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${RISK_STYLES[riskLevel]}`}
        >
          <span>
            {riskLevel} Risk · {riskScore}/100
          </span>
          <HelpTooltip
            label="Heuristic Risk Score"
            text="A deterministic 1–100 rule-based score combining net drawdown, gross loss, sector concentration, and worst holding move — not a statistical forecast."
          />
        </span>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p
          className={`inline-flex items-center gap-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl ${
            isNeg
              ? "text-drawdown"
              : isPos
                ? "text-cushion"
                : "text-slate-100"
          }`}
        >
          {isNeg ? (
            <ArrowDownRight className="h-7 w-7 shrink-0" aria-hidden="true" />
          ) : isPos ? (
            <ArrowUpRight className="h-7 w-7 shrink-0" aria-hidden="true" />
          ) : null}
          <span>{formatSignedINR(result.totalChangeINR)}</span>
        </p>

        <span
          className={`font-mono text-lg font-semibold tabular-nums ${
            isNeg
              ? "text-rose-300"
              : isPos
                ? "text-emerald-300"
                : "text-slate-400"
          }`}
        >
          ({formatPct(result.netImpactPct, 2, true)})
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
        Post-shock value:{" "}
        <strong className="font-mono font-semibold text-white">
          {formatINR(result.postShockPortfolioINR)}
        </strong>{" "}
        from{" "}
        <span className="font-mono text-slate-300">
          {formatINR(result.totalPortfolioINR)}
        </span>
      </p>

      <p className="mt-3 rounded-lg border border-borderSubtle/80 bg-bg/60 px-3.5 py-2.5 text-sm leading-relaxed text-slate-100">
        {takeaway}
      </p>
    </section>
  );
}
