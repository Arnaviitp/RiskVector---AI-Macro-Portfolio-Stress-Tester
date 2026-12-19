"use client";

import { ArrowRight, FlaskConical } from "lucide-react";
import type { HedgeIdea } from "@/lib/types";

interface HedgeCardProps {
  hedge: HedgeIdea;
  sourceAvailable: boolean;
  isActiveSimulation: boolean;
  onSimulate: (hedge: HedgeIdea) => void;
}

export function HedgeCard({
  hedge,
  sourceAvailable,
  isActiveSimulation,
  onSimulate,
}: HedgeCardProps) {
  return (
    <article
      className={`flex flex-col rounded-lg border p-3 transition ${
        isActiveSimulation
          ? "border-ai bg-ai/5"
          : "border-borderSubtle bg-bg/70"
      }`}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <h4 className="text-xs font-semibold text-white">{hedge.title}</h4>
        <span className="shrink-0 rounded bg-panelAlt px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ai tabular-nums">
          {hedge.suggestedShiftPct}% shift
        </span>
      </div>

      <div className="mb-2 inline-flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-300">
        <span className="rounded border border-borderSubtle bg-panel px-1.5 py-0.5">
          {hedge.fromSector}
        </span>
        <ArrowRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
        <span className="rounded border border-ai/30 bg-ai/10 px-1.5 py-0.5 text-cyan-200">
          {hedge.toSector}
        </span>
      </div>

      <p className="mb-1.5 text-[11px] text-slate-200">{hedge.action}</p>
      <p className="mb-1.5 text-[11px] leading-relaxed text-slate-400">
        <span className="font-medium text-slate-300">Rationale:</span>{" "}
        {hedge.rationale}
      </p>
      <p className="mb-3 text-[11px] leading-relaxed text-amber-200/80">
        <span className="font-medium text-warn">Trade-off:</span>{" "}
        {hedge.tradeoff}
      </p>

      <div className="mt-auto">
        <button
          type="button"
          disabled={!sourceAvailable}
          onClick={() => onSimulate(hedge)}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ai disabled:cursor-not-allowed disabled:opacity-50 ${
            isActiveSimulation
              ? "border-ai bg-ai/20 text-white"
              : "border-ai/40 bg-ai/10 text-ai hover:bg-ai/20"
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {isActiveSimulation ? "Simulated Below" : "Simulate This Hedge"}
          </span>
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
