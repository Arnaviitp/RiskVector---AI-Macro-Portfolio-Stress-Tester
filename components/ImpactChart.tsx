"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactINR, formatPct, formatSignedINR } from "@/lib/format";
import type { HoldingStressBreakdown } from "@/lib/types";

interface ImpactChartProps {
  breakdown: HoldingStressBreakdown[];
}

interface ChartDatum {
  name: string;
  fullName: string;
  sector: string;
  changeINR: number;
  pct: number;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}) {
  if (!active || !payload?.[0]) return null;
  const d = payload[0].payload;
  const isNeg = d.changeINR < 0;
  const isPos = d.changeINR > 0;
  return (
    <div className="rounded-lg border border-borderSubtle bg-bg px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-white">{d.fullName}</p>
      <p className="text-[11px] text-slate-400">{d.sector}</p>
      <p
        className={`mt-1 font-mono font-semibold tabular-nums ${
          isNeg ? "text-drawdown" : isPos ? "text-cushion" : "text-slate-200"
        }`}
      >
        {formatSignedINR(d.changeINR)} ({formatPct(d.pct, 2, true)})
      </p>
    </div>
  );
}

export function ImpactChart({ breakdown }: ImpactChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const data: ChartDatum[] = [...breakdown]
    .sort((a, b) => a.changeINR - b.changeINR)
    .map((item) => ({
      name: item.name.length > 16 ? `${item.name.slice(0, 15)}…` : item.name,
      fullName: item.name,
      sector: item.sector,
      changeINR: item.changeINR,
      pct: item.clampedPctChange,
    }));

  const maxAbs = Math.max(1000, ...data.map((d) => Math.abs(d.changeINR)));
  const domainPad = Math.ceil(maxAbs * 1.15);
  const chartHeight = Math.max(260, data.length * 44 + 44);

  const worst = data[0];
  const best = data[data.length - 1];
  const srSummary =
    data.length === 0
      ? "No holdings to chart."
      : `Per-holding Rupee impact chart for ${data.length} holdings. Largest loss: ${worst?.fullName} at ${formatSignedINR(worst?.changeINR ?? 0)} (${formatPct(worst?.pct ?? 0, 2, true)}). Strongest cushion: ${best?.fullName} at ${formatSignedINR(best?.changeINR ?? 0)} (${formatPct(best?.pct ?? 0, 2, true)}).`;

  return (
    <section
      aria-labelledby="impact-chart-heading"
      className="flex flex-col rounded-xl border border-borderSubtle bg-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="impact-chart-heading"
            className="text-sm font-semibold text-white"
          >
            Per-Holding Impact (₹)
          </h2>
          <p className="text-xs text-slate-400">
            Diverging view of gains (emerald) vs. losses (rose)
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-drawdown"
              aria-hidden="true"
            />
            Loses value
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-cushion"
              aria-hidden="true"
            />
            Cushions portfolio
          </span>
        </div>
      </div>

      <p className="sr-only">{srSummary}</p>

      {data.length === 0 ? (
        <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed border-borderSubtle text-xs text-slate-500">
          Add holdings to visualize per-holding Rupee impacts.
        </div>
      ) : !mounted ? (
        <div
          className="min-h-[260px] animate-pulse rounded-lg bg-bg/60"
          style={{ height: `${chartHeight}px` }}
        />
      ) : (
        <div
          role="img"
          aria-label={srSummary}
          className="min-h-[260px] w-full"
          style={{ height: `${chartHeight}px` }}
        >
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 8, right: 20, left: 8, bottom: 8 }}
            >
              <CartesianGrid
                stroke="#1E293B"
                strokeDasharray="3 3"
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[-domainPad, domainPad]}
                tickFormatter={(v: number) => formatCompactINR(v)}
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={{ stroke: "#334155" }}
                tickLine={{ stroke: "#334155" }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={118}
                tick={{ fill: "#CBD5E1", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(34, 211, 238, 0.06)" }}
                content={<CustomTooltip />}
              />
              <ReferenceLine x={0} stroke="#64748B" strokeWidth={1.5} />
              <Bar dataKey="changeINR" radius={[4, 4, 4, 4]} maxBarSize={24}>
                {data.map((entry, idx) => (
                  <Cell
                    key={`${entry.fullName}-${idx}`}
                    fill={
                      entry.changeINR < 0
                        ? "#F43F5E"
                        : entry.changeINR > 0
                          ? "#10B981"
                          : "#64748B"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
