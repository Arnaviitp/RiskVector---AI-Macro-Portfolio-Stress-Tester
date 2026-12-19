"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatINR, formatPct } from "@/lib/format";
import type { Sector, SectorImpact } from "@/lib/types";

interface SectorAllocationChartProps {
  sectorImpacts: SectorImpact[];
  largestSector: Sector | null;
  largestSectorWeightPct: number;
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
        {formatINR(s.beforeINR)} ({formatPct(s.weightPct, 1)})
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
        Shock: {formatPct(s.pctChange, 1, true)}
      </p>
    </div>
  );
}

export function SectorAllocationChart({
  sectorImpacts,
  largestSector,
  largestSectorWeightPct,
}: SectorAllocationChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const isConcentrated = largestSectorWeightPct >= 30;

  return (
    <section
      aria-labelledby="sector-allocation-heading"
      className="flex flex-col rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="sector-allocation-heading"
            className="text-sm font-semibold text-white"
          >
            Sector Allocation (Pre-Shock)
          </h2>
          <p className="text-xs text-slate-400">
            Largest:{" "}
            <span className="font-medium text-slate-200">
              {largestSector ?? "—"}
            </span>{" "}
            <span className="font-mono tabular-nums text-slate-300">
              ({formatPct(largestSectorWeightPct, 1)})
            </span>
          </p>
        </div>

        {isConcentrated && (
          <span className="inline-flex items-center gap-1 rounded-full border border-warn/40 bg-warn/10 px-2 py-0.5 text-[10px] font-semibold text-warn">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            High Concentration
          </span>
        )}
      </div>

      {sectorImpacts.length === 0 ? (
        <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-borderSubtle text-xs text-slate-500">
          Add holdings to view sector weights.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[170px_1fr]">
          <div className="relative mx-auto h-[170px] w-[170px]">
            {!mounted ? (
              <div className="h-full w-full animate-pulse rounded-full bg-bg/60" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sectorImpacts}
                    dataKey="beforeINR"
                    nameKey="sector"
                    innerRadius={48}
                    outerRadius={74}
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
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-sm font-semibold text-white tabular-nums">
                {formatPct(largestSectorWeightPct, 0)}
              </span>
              <span className="max-w-[82px] truncate text-[10px] text-slate-400">
                {largestSector}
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
                  />
                  <span className="truncate text-slate-200">{s.sector}</span>
                </div>
                <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                  <span className="text-slate-400">
                    {formatINR(s.beforeINR)}
                  </span>
                  <span className="w-11 text-right font-semibold text-slate-100">
                    {formatPct(s.weightPct, 1)}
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
