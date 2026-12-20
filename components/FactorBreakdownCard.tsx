"use client";

import { BarChart3 } from "lucide-react";
import { formatBps, formatPct, formatSignedINR, roundHalfAway } from "@/lib/format";
import type { StressResult } from "@/lib/types";
import { HelpTooltip } from "./HelpTooltip";

interface FactorBreakdownCardProps {
  result: StressResult;
}

interface FactorRow {
  key: string;
  label: string;
  inputLabel: string;
  impactINR: number;
  impactPct: number;
}

export function FactorBreakdownCard({ result }: FactorBreakdownCardProps) {
  if (result.totalPortfolioINR <= 0 || result.breakdown.length === 0) {
    return null;
  }

  // Raw per-factor Rupee attribution across all holdings
  let crudeINR = 0;
  let globalINR = 0;
  let inrINR = 0;
  let rateINR = 0;
  let anyClamped = false;

  for (const row of result.breakdown) {
    crudeINR += row.valueINR * (row.contributions.crudePct / 100);
    globalINR += row.valueINR * (row.contributions.globalPct / 100);
    inrINR += row.valueINR * (row.contributions.inrPct / 100);
    rateINR += row.valueINR * (row.contributions.ratePct / 100);
    if (row.wasClamped) anyClamped = true;
  }

  const rows: FactorRow[] = [
    {
      key: "crude",
      label: "Crude Oil (Brent)",
      inputLabel: formatPct(result.factors.crudePct, 2, true),
      impactINR: roundHalfAway(crudeINR, 0),
      impactPct: (crudeINR / result.totalPortfolioINR) * 100,
    },
    {
      key: "global",
      label: "Global Equities",
      inputLabel: formatPct(result.factors.globalEquityShockPct, 2, true),
      impactINR: roundHalfAway(globalINR, 0),
      impactPct: (globalINR / result.totalPortfolioINR) * 100,
    },
    {
      key: "inr",
      label: "USD / INR Move",
      inputLabel: formatPct(result.factors.inrWeaknessPct, 2, true),
      impactINR: roundHalfAway(inrINR, 0),
      impactPct: (inrINR / result.totalPortfolioINR) * 100,
    },
    {
      key: "rate",
      label: "RBI Repo Rate",
      inputLabel: formatBps(result.factors.rateBps),
      impactINR: roundHalfAway(rateINR, 0),
      impactPct: (rateINR / result.totalPortfolioINR) * 100,
    },
  ].sort((a, b) => Math.abs(b.impactINR) - Math.abs(a.impactINR));

  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.impactINR)));
  const rawSumINR = rows.reduce((s, r) => s + r.impactINR, 0);
  const roundingNoteDiff = result.totalChangeINR - rawSumINR;

  return (
    <section
      aria-labelledby="factor-tornado-heading"
      className="rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BarChart3 className="h-4 w-4 text-ai" aria-hidden="true" />
          <h2
            id="factor-tornado-heading"
            className="text-sm font-semibold text-white"
          >
            What Drives My Risk?
          </h2>
          <HelpTooltip
            label="Factor Attribution"
            text="Shows how much each of the 4 macro shocks adds or subtracts from your total portfolio in Rupees before ±45% clamping."
          />
        </div>
        <span className="text-[11px] text-slate-400">
          Ranked by largest Rupee impact
        </span>
      </div>

      <div className="space-y-2.5">
        {rows.map((row) => {
          const isNeg = row.impactINR < 0;
          const isPos = row.impactINR > 0;
          const barPct =
            row.impactINR === 0
              ? 0
              : Math.max(3, (Math.abs(row.impactINR) / maxAbs) * 100);

          return (
            <div key={row.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-medium text-slate-200">
                    {row.label}
                  </span>
                  <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                    {row.inputLabel}
                  </span>
                </div>
                <span
                  className={`shrink-0 font-mono font-semibold tabular-nums ${
                    isNeg
                      ? "text-drawdown"
                      : isPos
                        ? "text-cushion"
                        : "text-slate-400"
                  }`}
                >
                  {formatSignedINR(row.impactINR)}{" "}
                  <span className="text-[10px] font-normal opacity-80">
                    ({formatPct(row.impactPct, 2, true)})
                  </span>
                </span>
              </div>

              <div className="grid h-2 grid-cols-2 overflow-hidden rounded-full bg-bg">
                <div className="flex justify-end pr-[1px]">
                  {isNeg && (
                    <div
                      className="h-full rounded-l-full bg-drawdown transition-all duration-200"
                      style={{ width: `${barPct}%` }}
                    />
                  )}
                </div>
                <div className="flex justify-start pl-[1px]">
                  {isPos && (
                    <div
                      className="h-full rounded-r-full bg-cushion transition-all duration-200"
                      style={{ width: `${barPct}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {(anyClamped || roundingNoteDiff !== 0) && (
        <p className="mt-2.5 text-[10px] text-slate-500">
          {anyClamped
            ? "Note: One or more holdings hit the ±45.00% cap, so total net impact differs slightly from raw factor sum."
            : `Factor figures are rounded individually (reconciliation delta: ${formatSignedINR(roundingNoteDiff)}).`}
        </p>
      )}
    </section>
  );
}
