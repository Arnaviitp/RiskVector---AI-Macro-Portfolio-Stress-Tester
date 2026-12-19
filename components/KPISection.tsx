"use client";

import { ArrowDownRight, ArrowUpRight, ShieldAlert, Wallet } from "lucide-react";
import { formatINR, formatPct, formatSignedINR } from "@/lib/format";
import type { RiskLevel, StressResult } from "@/lib/types";
import { HelpTooltip } from "./HelpTooltip";

interface KPISectionProps {
  result: StressResult;
  riskScore: number;
  riskLevel: RiskLevel;
  isStale: boolean;
}

const RISK_STYLES: Record<RiskLevel, string> = {
  Low: "border-cushion/40 bg-cushion/10 text-cushion",
  Moderate: "border-ai/40 bg-ai/10 text-ai",
  High: "border-warn/40 bg-warn/10 text-warn",
  Severe: "border-drawdown/40 bg-drawdown/10 text-drawdown",
};

export function KPISection({
  result,
  riskScore,
  riskLevel,
  isStale,
}: KPISectionProps) {
  const isPositive = result.totalChangeINR > 0;
  const isNegative = result.totalChangeINR < 0;
  const totalAbsMove = result.grossLossINR + result.cushionINR;
  const lossSharePct =
    totalAbsMove > 0 ? (result.grossLossINR / totalAbsMove) * 100 : 0;
  const cushionSharePct =
    totalAbsMove > 0 ? (result.cushionINR / totalAbsMove) * 100 : 0;

  return (
    <section
      aria-label="Key stress test metrics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Post-Shock Portfolio Value */}
      <div className="rounded-xl border border-borderSubtle bg-panel p-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Post-Shock Value</span>
          <Wallet className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        </div>
        <p className="font-mono text-xl font-semibold text-white tabular-nums sm:text-2xl">
          {formatINR(result.postShockPortfolioINR)}
        </p>
        <p className="mt-1 text-xs text-slate-400 tabular-nums">
          Before: {formatINR(result.totalPortfolioINR)}
        </p>
      </div>

      {/* 2. Net Rupee Impact */}
      <div className="rounded-xl border border-borderSubtle bg-panel p-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Net Rupee Impact</span>
          {isNegative ? (
            <ArrowDownRight
              className="h-4 w-4 text-drawdown"
              aria-hidden="true"
            />
          ) : isPositive ? (
            <ArrowUpRight className="h-4 w-4 text-cushion" aria-hidden="true" />
          ) : null}
        </div>
        <p
          className={`font-mono text-xl font-semibold tabular-nums sm:text-2xl ${
            isNegative
              ? "text-drawdown"
              : isPositive
                ? "text-cushion"
                : "text-slate-200"
          }`}
        >
          {formatSignedINR(result.totalChangeINR)}
        </p>
        <p className="mt-1 text-xs tabular-nums">
          <span
            className={
              isNegative
                ? "text-rose-300"
                : isPositive
                  ? "text-emerald-300"
                  : "text-slate-400"
            }
          >
            {formatPct(result.netImpactPct, 2, true)}
          </span>
          <span className="ml-2 inline-flex items-center gap-1 text-slate-500">
            Drawdown: {formatPct(result.drawdownPct, 2, false)}
            <HelpTooltip
              label="Drawdown"
              text="Percentage decline from starting portfolio value: max(0, −Net %). Zero when the portfolio is flat or up."
            />
          </span>
        </p>
      </div>

      {/* 3. Gross Loss vs Natural Cushion */}
      <div className="rounded-xl border border-borderSubtle bg-panel p-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span className="inline-flex items-center gap-1">
            Loss vs. Cushion
            <HelpTooltip
              label="Natural Cushion"
              text="Sum of all positive holding gains under this scenario that offset losses elsewhere in your portfolio."
            />
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 font-mono text-sm font-semibold tabular-nums">
          <span className="text-drawdown">
            -{formatINR(result.grossLossINR)}
          </span>
          <span className="text-cushion">
            +{formatINR(result.cushionINR)}
          </span>
        </div>
        <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-bg">
          {totalAbsMove > 0 ? (
            <>
              <div
                className="h-full bg-drawdown transition-all duration-200"
                style={{ width: `${lossSharePct}%` }}
                title={`Gross loss: ${formatINR(result.grossLossINR)}`}
              />
              <div
                className="h-full bg-cushion transition-all duration-200"
                style={{ width: `${cushionSharePct}%` }}
                title={`Natural cushion: ${formatINR(result.cushionINR)}`}
              />
            </>
          ) : (
            <div className="h-full w-full bg-slate-700" />
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          Gross downside offset by gains
        </p>
      </div>

      {/* 4. Risk Score */}
      <div className="rounded-xl border border-borderSubtle bg-panel p-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Heuristic Risk Score</span>
          <ShieldAlert className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-2.5">
          <p className="font-mono text-xl font-semibold text-white tabular-nums sm:text-2xl">
            {riskScore}
            <span className="text-sm font-normal text-slate-500">/100</span>
          </p>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${RISK_STYLES[riskLevel]}`}
          >
            {riskLevel}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          {isStale
            ? "Live heuristic score (AI outdated)"
            : "Rule-based heuristic, not a forecast"}
        </p>
      </div>
    </section>
  );
}
