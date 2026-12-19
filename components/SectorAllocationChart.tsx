"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatINR, formatPct } from "@/lib/format";
import type {
  ConcentrationLevel,
  Sector,
  SectorImpact,
} from "@/lib/types";
import { HelpTooltip } from "./HelpTooltip";

interface SectorAllocationChartProps {
  sectorImpacts: SectorImpact[];
  largestSectors: Sector[];
  largestSectorLabel: string;
  largestSectorWeightPct: number;
  topTwoWeightPct: number;
  hhi: number;
  hhiLevel: ConcentrationLevel;
}

const SECTOR_COLORS: Record<Sector, string> = {
  IT: "#22D3EE",
  Banking: "#3B82F6",
  Auto: "#F97316",
  Paints: "#F43F5E",
  "Upstream Energy": "#EAB308",
  "Downstream Energy": "#FB7185",
  Pharma: "#A78BFA",
  FMCG: "#14B8A6",
  Gold: "#F59E0B",
  Debt: "#10B981",
};

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: SectorImpact }>;
}) {
  if (!active || !payload?.[0]) return null;
  const s = payload[0].payload;
  return (
    <div className="rounded-lg border border-borderSubtle bg-bg px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-white">{s.sector}</p>
      <p className="mt-1 font-mono text-slate-200 tabular-nums">
        {formatINR(s.beforeINR)} ({formatPct(s.weightPct, 2, false)})
      </p>
      <p
        className={`font-mono text-[11px] tabular-nums ${
          s.changeINR < 0
            ? "text-drawdown"
            : s.changeINR > 0
              ? "text-cushion"
              : "text-slate-400"
        }`}
      >
        Shock: {formatPct(s.pctChange, 2, true)}
      </p>
    </div>
  );
}

export function SectorAllocationChart({
  sectorImpacts,
  largestSectors,
  largestSectorLabel,
  largestSectorWeightPct,
  topTwoWeightPct,
  hhi,
  hhiLevel,
}: SectorAllocationChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const hasTie = largestSectors.length > 1;
  const isConcentrated = largestSectorWeightPct >= 30 || hhi >= 2500;
  const leaderSummary = hasTie
    ? `${largestSectorLabel} (${formatPct(largestSectorWeightPct, 2, false)} each)`
    : `${largestSectorLabel} (${formatPct(largestSectorWeightPct, 2, false)})`;

  const srSummary =
    sectorImpacts.length === 0
      ? "No sectors allocated."
      : `Sector allocation led by ${leaderSummary}. Top-2 combined weight is ${formatPct(topTwoWeightPct, 2, false)}. HHI concentration is ${hhi.toLocaleString("en-IN")} out of 10,000 (${hhiLevel}).`;

  return (
    <section
      aria-labelledby="sector-allocation-heading"
      className="flex flex-col rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id="sector-allocation-heading"
            className="text-sm font-semibold text-white"
          >
            Sector Allocation (Pre-Shock)
          </h2>
          <p className="text-xs text-slate-400">
            Largest:{" "}
            <span className="font-medium text-slate-200">{leaderSummary}</span>
          </p>
        </div>

        {isConcentrated && (
          <span
            aria-label={`High concentration alert: ${leaderSummary}`}
            className="inline-flex items-center gap-1 rounded-full border border-warn/40 bg-warn/10 px-2 py-0.5 text-[10px] font-semibold text-warn"
          >
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            {hasTie ? "Tied Concentration" : "High Concentration"}
          </span>
        )}
      </div>

      {/* Concentration metrics strip: Top-2 & HHI */}
      {sectorImpacts.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-borderSubtle bg-bg/60 px-2.5 py-1.5">
            <span className="block text-[9px] uppercase tracking-wider text-slate-500">
              Top-2 Combined
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {formatPct(topTwoWeightPct, 2, false)}
            </span>
          </div>
          <div className="rounded-lg border border-borderSubtle bg-bg/60 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wider text-slate-500">
              <span>HHI Concentration (0–10,000)</span>
              <HelpTooltip
                label="HHI Concentration"
                text="Lower = more diverse (10,000 = 100% in one sector). Under 1,500 is Low, 1,500–2,499 Moderate, 2,500+ High."
              />
            </span>
            <span
              className={`block font-mono font-semibold tabular-nums ${
                hhiLevel === "High"
                  ? "text-drawdown"
                  : hhiLevel === "Moderate"
                    ? "text-warn"
                    : "text-cushion"
              }`}
            >
              {hhi.toLocaleString("en-IN")} · {hhiLevel}
            </span>
          </div>
        </div>
      )}

      <p className="sr-only">{srSummary}</p>

      {sectorImpacts.length === 0 ? (
        <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed border-borderSubtle text-xs text-slate-500">
          Add holdings to view sector weights.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[190px_1fr]">
          <div
            role="img"
            aria-label={srSummary}
            className="relative mx-auto h-[190px] w-[190px] min-h-[190px]"
          >
            {!mounted ? (
              <div className="h-[190px] w-[190px] animate-pulse rounded-full bg-bg/60" />
            ) : (
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={sectorImpacts}
                    dataKey="beforeINR"
                    nameKey="sector"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={sectorImpacts.length > 1 ? 2 : 0}
                    stroke="#0D1424"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {sectorImpacts.map((entry) => (
                      <Cell
                        key={entry.sector}
                        fill={SECTOR_COLORS[entry.sector]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
              <span className="font-mono text-sm font-semibold text-white tabular-nums">
                {formatPct(largestSectorWeightPct, 2, false)}
              </span>
              <span className="max-w-[92px] text-[10px] leading-tight text-slate-300">
                {hasTie ? `${largestSectorLabel} (tied)` : largestSectorLabel}
              </span>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs">
            {sectorImpacts.map((s) => (
              <li
                key={s.sector}
                className="flex items-center justify-between gap-2 rounded-md bg-bg/50 px-2.5 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: SECTOR_COLORS[s.sector] }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-slate-200">{s.sector}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2.5 font-mono tabular-nums">
                  <span className="text-slate-400">
                    {formatINR(s.beforeINR)}
                  </span>
                  <span className="w-14 text-right font-semibold text-slate-100">
                    {formatPct(s.weightPct, 2, false)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
