"use client";

import { Info, Loader2, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { formatBps, formatPct } from "@/lib/format";
import { FACTOR_BOUNDS, type MacroShockFactors } from "@/lib/types";

interface MacroSlidersProps {
  factors: MacroShockFactors;
  scenarioLabel: string;
  onChangeFactor: (key: keyof MacroShockFactors, value: number) => void;
  onResetFactors: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  isStale: boolean;
  canAnalyze: boolean;
}

interface SliderMeta {
  key: keyof MacroShockFactors;
  label: string;
  tooltip: string;
  positiveMeaning: string;
  negativeMeaning: string;
  formatValue: (v: number) => string;
}

const SLIDER_META: SliderMeta[] = [
  {
    key: "crudePct",
    label: "Crude Oil (Brent)",
    tooltip:
      "Percentage shock to Brent crude oil price. Positive values represent an oil spike; negative values represent an oil decline.",
    positiveMeaning: "+ = Oil Spike",
    negativeMeaning: "− = Oil Drop",
    formatValue: (v) => formatPct(v, 2, true),
  },
  {
    key: "rateBps",
    label: "RBI Repo Rate",
    tooltip:
      "RBI policy repo rate movement in basis points (100 bps = 1.00%). Positive values mean a rate hike; negative values mean a rate cut.",
    positiveMeaning: "+ = Rate Hike",
    negativeMeaning: "− = Rate Cut",
    formatValue: (v) => formatBps(v),
  },
  {
    key: "inrWeaknessPct",
    label: "USD / INR Move",
    tooltip:
      "Exchange rate shock. Positive values mean Rupee depreciation (weaker INR vs USD, hurting importers and lifting IT/Pharma exporters).",
    positiveMeaning: "+ = Weaker INR",
    negativeMeaning: "− = Stronger INR",
    formatValue: (v) => formatPct(v, 2, true),
  },
  {
    key: "globalEquityShockPct",
    label: "Global Equities",
    tooltip:
      "Broad global equity shock. Negative values represent a sell-off (risk-off); positive values represent a rally (risk-on).",
    positiveMeaning: "+ = Global Rally",
    negativeMeaning: "− = Sell-Off",
    formatValue: (v) => formatPct(v, 2, true),
  },
];

export function MacroSliders({
  factors,
  scenarioLabel,
  onChangeFactor,
  onResetFactors,
  onAnalyze,
  isAnalyzing,
  isStale,
  canAnalyze,
}: MacroSlidersProps) {
  return (
    <section
      aria-labelledby="macro-sliders-heading"
      className="no-print rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="h-4 w-4 text-ai" aria-hidden="true" />
          <h2
            id="macro-sliders-heading"
            className="text-sm font-semibold text-white"
          >
            Custom Macro Shocks
          </h2>
        </div>
        <button
          type="button"
          onClick={onResetFactors}
          className="inline-flex items-center gap-1 rounded-md border border-borderSubtle bg-panelAlt px-2 py-1 text-[11px] text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Zero
        </button>
      </div>

      <p className="mb-3 truncate rounded-md border border-borderSubtle bg-bg/70 px-2.5 py-1.5 text-[11px] text-slate-400">
        Active:{" "}
        <span className="font-medium text-slate-200">{scenarioLabel}</span>
      </p>

      <div className="space-y-4">
        {SLIDER_META.map((meta) => {
          const bounds = FACTOR_BOUNDS[meta.key];
          const val = factors[meta.key];
          const isNeutral = val === 0;
          const isAdverse =
            (meta.key === "crudePct" && val > 0) ||
            (meta.key === "rateBps" && val > 0) ||
            (meta.key === "inrWeaknessPct" && val > 0) ||
            (meta.key === "globalEquityShockPct" && val < 0);

          return (
            <div key={meta.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`slider-${meta.key}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200"
                >
                  <span>{meta.label}</span>
                  <span
                    title={meta.tooltip}
                    className="cursor-help text-slate-500 transition hover:text-slate-300"
                    aria-label={meta.tooltip}
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </label>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    isNeutral
                      ? "text-slate-400"
                      : isAdverse
                        ? "text-drawdown"
                        : "text-cushion"
                  }`}
                >
                  {meta.formatValue(val)}
                </span>
              </div>

              <input
                id={`slider-${meta.key}`}
                type="range"
                min={bounds.min}
                max={bounds.max}
                step={bounds.step}
                value={val}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  if (Number.isFinite(num)) {
                    onChangeFactor(meta.key, num);
                  }
                }}
                className="rv-slider"
              />

              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span className="tabular-nums">
                  {bounds.min} ({meta.negativeMeaning})
                </span>
                <span className="tabular-nums">
                  +{bounds.max} ({meta.positiveMeaning})
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 border-t border-borderSubtle pt-3">
        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing || !canAnalyze}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-ai/60 bg-ai/15 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-ai/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-ai disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-ai" aria-hidden="true" />
              <span>Analyzing Portfolio…</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-ai" aria-hidden="true" />
              <span>
                {isStale ? "Re-Analyze with AI" : "Analyze with AI"}
              </span>
            </>
          )}
        </button>
        <p className="mt-1.5 text-center text-[10px] text-slate-500">
          Rupee math updates instantaneously offline. AI diagnostics run only on
          click.
        </p>
      </div>
    </section>
  );
}
